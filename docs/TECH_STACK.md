# TECH STACK: SIAT (Sistem Informasi Aset TI)

Dokumen ini berisi tech stack SIAT berdasarkan `PRD.md`: **React** sebagai frontend, **Supabase** sebagai backend, **Tailwind CSS + shadcn/ui** untuk tampilan, dan **JavaScript biasa** (tanpa TypeScript).

Versi 2.2 | Status: Draft

> **Dokumen terkait:** `PRD.md` (kebutuhan), `ARCHITECTURE.md` (arsitektur SPA + Supabase, alur, scheduler), `DATABASE.md` (kamus data, RLS, fungsi SQL, seeder), `API.md` (kontrak data, RPC, dan Edge Function), `DESIGN.md` (desain antarmuka dan token tema), dan `TASKS.md` (urutan dan rincian pengerjaan). Dokumen ini fokus pada **pilihan teknologi** dan cara setup.

## 1. Ringkasan Rekomendasi

| Lapisan | Pilihan |
|---|---|
| Bahasa | JavaScript (ES Modules) di frontend dan Edge Function |
| Frontend | React + Vite |
| UI | Tailwind CSS v4 + shadcn/ui (komponen disalin ke repo dan dapat diubah) |
| Backend | Supabase (tanpa server Express terpisah) |
| Database | PostgreSQL (dari Supabase), skema dikelola lewat migrasi SQL |
| Logika bisnis | Fungsi SQL (RPC, PL/pgSQL), trigger, constraint, dan RLS |
| Autentikasi | Supabase Auth (email dan password) |
| File | Supabase Storage (foto aset) |
| Jadwal | pg_cron (job harian dan mingguan di database) |
| Fungsi server | Supabase Edge Function, hanya untuk hal yang butuh `service_role` (kelola akun pengguna) |
| Validasi | Zod (formulir di klien) dan constraint database (penentu akhir) |
| Deploy | Vercel atau Netlify (frontend), Supabase Cloud (backend) |

**Alasan singkat:** tidak perlu membangun dan meng-host API sendiri. Database, login, penyimpanan file, dan jadwal sudah disediakan Supabase, sehingga waktu lebih banyak untuk logika sistem. Aturan bisnis (status aset, peminjaman) ditulis sekali di database sehingga tidak bisa dilewati dari browser. Tailwind dan shadcn/ui memberi komponen yang rapi, aksesibel, dan mudah disesuaikan dengan token tema di `DESIGN.md`.

## 2. Arsitektur Singkat

```mermaid
flowchart LR
    U["Browser"] --> FE["React SPA (Vite)"]
    FE -->|"supabase-js: Auth"| AUTH["Supabase Auth"]
    FE -->|"supabase-js: tabel dan RPC (JWT)"| API["PostgREST (otomatis)"]
    FE -->|"supabase-js: Storage"| ST["Supabase Storage"]
    FE -->|"invoke (hanya Admin)"| EF["Edge Function admin-users"]
    API --> DB[("PostgreSQL: RLS, trigger, fungsi SQL")]
    EF --> AUTH
    EF --> DB
    CRON["pg_cron"] --> DB
    ST --> DB
```

## 3. Frontend

| Kebutuhan | Pilihan | Alasan |
|---|---|---|
| Framework | **React** + **Vite** (template JavaScript) | Build cepat, setup ringan, cocok untuk SPA |
| Styling | **Tailwind CSS v4** (`@tailwindcss/vite`) | Utility class, mobile-first, token lewat CSS variable |
| Komponen UI | **shadcn/ui** (varian JavaScript, `components.json` dengan `"tsx": false`) | Komponen aksesibel (berbasis Radix) yang kodenya ada di repo, bebas diubah |
| Ikon | **lucide-react** | Ikon SVG resmi pasangan shadcn (`DESIGN.md` melarang emoji sebagai ikon) |
| Routing | **React Router** | Standar SPA, mendukung protected route per peran |
| Data fetching | **TanStack Query** | Cache, loading dan error state, refetch otomatis |
| Klien backend | **@supabase/supabase-js** | Auth, query tabel, RPC, Storage, dan Edge Function dari satu klien |
| State auth | **React Context** | Menyimpan sesi dan profil (peran) tanpa library tambahan |
| Form | **React Hook Form** + **Zod** + `@hookform/resolvers` (komponen `Form` shadcn) | Validasi inline, pesan error bahasa Indonesia |
| Notifikasi toast | **Sonner** (komponen `sonner` shadcn) | Ringan dan aksesibel |
| Tema terang dan gelap | Kelas `dark` pada `<html>` + CSS variable | Token warna ada di `DESIGN.md` bagian 3. Pilihan tema disimpan di `localStorage` |
| Font | **Inter** (`@fontsource-variable/inter`) | Self-host |
| Grafik | **Recharts** lewat komponen `chart` shadcn | Dashboard (FR-25, FR-30), warna dari `--chart-n` |
| QR code (buat) | **qrcode.react** | Label QR per aset (FR-12) |
| QR code (scan, opsional) | **html5-qrcode** | Stock opname lewat kamera (FR-38) |
| Tanggal | **date-fns** (locale `id`) | Dipakai juga oleh komponen `calendar` shadcn |
| Ekspor Excel | **exceljs** | Dibuat di browser dari data RPC laporan (FR-34) |
| Ekspor PDF | **jspdf** + **jspdf-autotable** | Dibuat di browser dari data RPC laporan (FR-34) |
| Import CSV (opsional) | **papaparse** | Membaca file di browser, lalu dikirim ke RPC (FR-14) |

Komponen shadcn yang dipakai (ditambahkan dengan `npx shadcn@latest add ...`): `button`, `input`, `textarea`, `label`, `form`, `select`, `checkbox`, `radio-group`, `popover`, `command` (untuk combobox), `calendar`, `dialog`, `alert-dialog`, `sheet`, `drawer`, `dropdown-menu`, `tabs`, `table`, `card`, `badge`, `alert`, `skeleton`, `progress`, `tooltip`, `separator`, `breadcrumb`, `pagination`, `chart`, `sonner`.

## 4. Backend (Supabase)

| Kebutuhan | Pilihan | Alasan |
|---|---|---|
| Database | **PostgreSQL** (Supabase) | Relasional, cocok untuk data aset, mendukung RLS dan fungsi |
| API data | **PostgREST** (otomatis dari skema) | CRUD sederhana tanpa menulis server |
| Logika bisnis | **Fungsi SQL (RPC)** dalam PL/pgSQL | Perubahan multi-tabel dalam satu transaksi, dipanggil dengan `supabase.rpc(...)` |
| Hak akses | **Row Level Security** + `GRANT` per kolom | Aturan akses berada di database, tidak bisa dilewati dari browser |
| Autentikasi | **Supabase Auth** | Hash password, JWT, refresh token, rate limit bawaan |
| Penyimpanan file | **Supabase Storage** (bucket `asset-photos`) | Foto aset tidak hilang saat redeploy |
| Jadwal | **pg_cron** | Cek garansi, lisensi, overdue, jadwal servis (FR-19, FR-26 s/d FR-29, FR-31) |
| Audit | **Trigger** dan fungsi `write_audit` | Tercatat otomatis, tidak bergantung pada kode klien |
| Edge Function | **`admin-users`** (Deno, ditulis dengan JavaScript biasa) | Membuat dan mengubah akun butuh `service_role` yang tidak boleh ada di browser |
| Migrasi | **Supabase CLI** (`supabase/migrations`) | Skema terversi dan bisa diulang di lokal maupun production |
| Pengembangan lokal | **Supabase CLI** + Docker (`supabase start`) | Database, Auth, Storage, dan Studio lengkap di laptop |
| Uji database | **pgTAP** (`supabase test db`) | Menguji RLS, grant, dan fungsi |

## 5. Database

Database adalah **PostgreSQL** bawaan Supabase. Tidak ada pilihan MySQL pada stack ini.

- Tipe data penting: `date` untuk tanggal tanpa jam (dikirim sebagai `YYYY-MM-DD`), `timestamptz` untuk waktu kejadian, `numeric(15,2)` untuk uang, `jsonb` untuk detail audit, dan tipe `enum` untuk status.
- Penamaan: tabel dan kolom `snake_case` (`kode_aset`, `tgl_beli`). Nama yang sama dipakai di SQL, respons Supabase, dan kode React, jadi tidak ada pemetaan nama.
- Zona waktu: server menyimpan waktu UTC. Perhitungan "hari ini" memakai `public.today_wib()` (Asia/Jakarta).

Rancangan tabel lengkap, RLS, fungsi, dan seeder ada di `DATABASE.md`.

## 6. Autentikasi dan Otorisasi

- Login memakai `supabase.auth.signInWithPassword({ email, password })`. Pendaftaran mandiri **dimatikan** di pengaturan Auth; akun dibuat Admin lewat Edge Function `admin-users`.
- Supabase Auth menerbitkan access token (JWT, umur 1 jam) dan refresh token. `supabase-js` menyimpan sesi di `localStorage` dan memperbaruinya otomatis. Token dikirim sebagai header `Authorization`, bukan cookie.
- Peran (`ADMIN` atau `STAF_TI`) disimpan di tabel `profiles`. Fungsi `is_active_staff()` dan `is_admin()` dipakai oleh kebijakan RLS dan fungsi RPC.
- Di frontend, `ProtectedRoute` menyembunyikan menu sesuai peran. Penyembunyian UI hanya kenyamanan, **pengecekan sebenarnya ada di database** (RLS, grant, dan pemeriksaan di dalam fungsi).
- Karena token berada di `localStorage`, risiko utamanya adalah XSS. Mitigasi: React meng-escape output, jangan memakai `dangerouslySetInnerHTML`, dan pasang header CSP di hosting. Bahkan jika token bocor, hak aksesnya tetap dibatasi RLS.
- Kunci `anon` (publishable) boleh ada di frontend. Kunci `service_role` **tidak boleh** ada di kode klien dan hanya tersedia di Edge Function dan skrip seed lokal.

## 7. Kebutuhan PRD dan Pemetaannya ke Tech Stack

| Kebutuhan PRD | Teknologi |
|---|---|
| Login dan RBAC (FR-01 s/d FR-04) | Supabase Auth, tabel `profiles`, RLS, Edge Function `admin-users`, React Router |
| Master data (FR-05 s/d FR-07) | Tabel + RLS, komponen `table` dan `form` shadcn |
| CRUD aset, filter, pencarian (FR-08, FR-11) | PostgREST lewat supabase-js, TanStack Query, `table` shadcn |
| Kode aset otomatis (FR-09) | Trigger `BEFORE INSERT` dan tabel `asset_counters` |
| Foto aset (FR-10) | Supabase Storage |
| QR code (FR-12) | qrcode.react |
| Riwayat aset (FR-13) | Relasi tabel, tiga query paralel di halaman detail |
| Import CSV (FR-14) | papaparse + RPC `import_assets` |
| Peminjaman dan perpindahan aset (FR-15 s/d FR-20) | RPC `create_loan`, `return_loan`, `transfer_asset` |
| Pemeliharaan (FR-21 s/d FR-24) | RPC `create_maintenance`, `start_maintenance`, `complete_maintenance`, `cancel_maintenance` |
| Dashboard dan grafik (FR-25 s/d FR-30) | RPC `monitoring_*`, Recharts (`chart` shadcn) |
| Notifikasi (FR-31, FR-32) | Tabel `notifications` (dengan `dedup_key`), polling TanStack Query, Edge Function email (opsional) |
| Laporan PDF/Excel (FR-33 s/d FR-35) | RPC `report_*`, exceljs, jspdf |
| Audit log (FR-36, FR-37) | Trigger audit dan fungsi `write_audit` ke tabel `audit_logs` |
| Stock opname (FR-38) | html5-qrcode |

## 8. Struktur Proyek (Monorepo Sederhana)

```text
siat/
├── client/                      # React + Vite (JavaScript)
│   ├── components.json          # konfigurasi shadcn ("tsx": false)
│   ├── jsconfig.json            # alias @ ke src
│   ├── vite.config.js
│   ├── src/
│   │   ├── api/                 # fungsi pemanggil Supabase per modul (assets.js, loans.js, ...)
│   │   ├── components/
│   │   │   ├── ui/              # komponen shadcn (hasil `shadcn add`)
│   │   │   ├── layout/          # AppShell, Sidebar, BottomNav, Header
│   │   │   └── shared/          # StatusBadge, LifeBadge, EmptyState, ResponsivePanel, ...
│   │   ├── context/             # AuthContext, ThemeContext
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── assets/
│   │   │   ├── loans/
│   │   │   ├── maintenances/
│   │   │   ├── licenses/
│   │   │   ├── dashboard/
│   │   │   ├── reports/
│   │   │   ├── users/
│   │   │   ├── master/
│   │   │   └── notifications/
│   │   ├── hooks/               # useBreakpoint, useAssets, ...
│   │   ├── lib/                 # supabase.js, utils.js (cn), constants.js, format.js, errors.js
│   │   ├── routes/              # ProtectedRoute, daftar route
│   │   ├── index.css            # Tailwind + token tema
│   │   └── main.jsx
│   └── package.json
├── supabase/
│   ├── config.jsonc              # konfigurasi Auth, Storage, Edge Function
│   ├── migrations/              # skema, fungsi, RLS, jadwal (berurutan, di-commit)
│   ├── functions/
│   │   └── admin-users/         # Edge Function (Deno)
│   ├── tests/                   # tes pgTAP (*.test.sql)
│   └── seed.sql                 # data awal (tanggal relatif)
├── scripts/
│   └── seed-users.js            # membuat akun demo lewat Admin API (service_role)
├── AGENTS.md                    # panduan untuk AI coding agent
├── docs/                        # PRD.md, TECH_STACK.md, ARCHITECTURE.md, DATABASE.md, API.md, DESIGN.md, TASKS.md
└── README.md
```

Pola kode: `komponen halaman → hook (TanStack Query) → api/*.js → supabase-js → database`. Halaman tidak memanggil `supabase` langsung. Logika bisnis (aturan status aset, peminjaman) ada di **fungsi SQL**, bukan di komponen React.

## 9. Pengujian dan Kualitas Kode

| Kebutuhan | Alat |
|---|---|
| Tes database (RLS, grant, RPC, trigger) | pgTAP lewat `supabase test db` |
| Tes frontend (opsional) | Vitest + React Testing Library |
| Linting | ESLint (konfigurasi bawaan Vite) |
| Format | Prettier (pengaturan bawaan + `prettier-plugin-tailwindcss`) |
| Uji manual | Skenario black box sesuai kriteria penerimaan PRD (ini yang paling penting untuk tugas kuliah) |

### Konfigurasi Development Tooling (PC-004)

Mengikuti prinsip **Default-First Development** pada `AGENTS.md`, gunakan konfigurasi bawaan resmi dengan penyesuaian seminimal mungkin.

- **ESLint:** pertahankan konfigurasi bawaan Vite untuk React dan JavaScript.
- **Prettier:** gunakan pengaturan formatting bawaan tanpa custom style rules.
- **Tailwind CSS:** gunakan `prettier-plugin-tailwindcss` dengan `tailwindStylesheet` yang mengarah ke `./src/index.css` untuk Tailwind CSS v4.
- **Aksesibilitas:** penggunaan `eslint-plugin-jsx-a11y` ditunda sampai tersedia versi yang kompatibel dengan ESLint yang masih didukung. Standar dan pengujian aksesibilitas pada `DESIGN.md` tetap berlaku.
- **Editor:** gunakan ekstensi VS Code yang direkomendasikan tanpa mewajibkan custom workspace settings.

Perintah kualitas kode dijalankan dari direktori `client/`:

| Perintah | Fungsi |
|---|---|
| `npm run lint` | Memeriksa kualitas kode dengan ESLint |
| `npm run format` | Memformat source code dengan Prettier |
| `npm run format:check` | Memeriksa formatting tanpa mengubah berkas |

Skrip formatting dibatasi pada direktori `client/src/`. Environment files, `node_modules/`, `dist/`, dan `package-lock.json` dikecualikan melalui `.prettierignore`.

## 10. Development Tools

| Kebutuhan | Alat |
|---|---|
| Editor | VS Code (ekstensi ESLint, Prettier, Tailwind CSS IntelliSense) |
| Database dan Supabase lokal | Supabase CLI + Docker Desktop |
| Lihat dan ubah data (development) | Supabase Studio (`http://127.0.0.1:54323`), DBeaver |
| Tes email lokal | Inbucket (`http://127.0.0.1:54324`) |
| Desain UI | Figma |
| Diagram | Mermaid, draw.io |
| Versi kontrol | Git + GitHub |

## 11. Deployment

| Komponen | Opsi gratis / murah | Catatan |
|---|---|---|
| Frontend | Vercel atau Netlify | Build otomatis dari GitHub. Tambahkan aturan rewrite SPA |
| Backend | Supabase Cloud (proyek gratis) | Database, Auth, Storage, Edge Function, dan pg_cron dalam satu proyek |
| Skema | `supabase db push` | Menerapkan migrasi ke proyek cloud |
| Alternatif | Supabase self-host di VPS | Lebih rumit, tidak disarankan untuk tugas kuliah |

**Catatan:** proyek Supabase gratis dapat **dijeda** jika lama tidak dipakai (cek ketentuan terbaru di dashboard). Saat dijeda, aplikasi dan jadwal pg_cron berhenti. Buka dan pulihkan proyek sebelum demo, dan sediakan tombol manual untuk memicu pengecekan garansi dan overdue (RPC `run_jobs`). Kalau dosen hanya meminta demo lokal, cukup jalankan Supabase lokal dan frontend di laptop.

## 12. Environment Variable

**client/.env.local** (development lokal; nilai dari `supabase status`)

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=isi_dengan_anon_key_dari_supabase_status
```

**Production** (diatur di dashboard Vercel/Netlify)

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-atau-publishable-key>
```

**scripts/.env** (hanya untuk skrip seed lokal, **tidak di-commit**)

```env
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_SERVICE_ROLE_KEY=isi_dari_supabase_status
```

Edge Function menerima `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` secara otomatis dari platform. Rahasia tambahan (misal kunci layanan email) diatur dengan `supabase secrets set`.

## 13. Langkah Setup Awal

```bash
# 1. Repo dan Supabase lokal (Docker Desktop harus berjalan)
mkdir siat && cd siat
git init
npx supabase init
npx supabase start            # catat API URL dan anon key dari output atau `supabase status`

# 2. Frontend (template JavaScript, bukan react-ts)
npm create vite@latest client -- --template react
cd client
npm i tailwindcss @tailwindcss/vite
# tambahkan plugin tailwindcss() dan alias "@" di vite.config.js, buat jsconfig.json
# isi src/index.css dengan: @import "tailwindcss";
npx shadcn@latest init        # pilih JavaScript (components.json: "tsx": false)
npx shadcn@latest add button input label form select dialog sheet drawer alert-dialog \
      dropdown-menu tabs table card badge alert skeleton popover command calendar \
      checkbox radio-group textarea progress tooltip breadcrumb pagination chart sonner
npm i @supabase/supabase-js react-router-dom @tanstack/react-query react-hook-form zod \
      @hookform/resolvers lucide-react recharts date-fns qrcode.react html5-qrcode \
      papaparse exceljs jspdf jspdf-autotable @fontsource-variable/inter
cd ..

# 3. Skema database (dari DATABASE.md, simpan sebagai migrasi)
npx supabase migration new init_schema     # isi berkas yang dibuat, ulangi per migrasi
npx supabase db reset                      # menerapkan semua migrasi + seed.sql
node scripts/seed-users.js                 # membuat akun demo (butuh scripts/.env)

# 4. Edge Function
npx supabase functions new admin-users
npx supabase functions serve admin-users   # uji lokal
```

Selama pengembangan, ubah skema **hanya lewat berkas migrasi** (`supabase migration new`), lalu `supabase db reset` agar lokal selalu sama dengan repo.

## 14. Alternatif yang Dipertimbangkan

| Alternatif | Kelebihan | Kenapa tidak dipilih |
|---|---|---|
| **TypeScript** | Lebih sedikit bug, autocomplete lebih baik | Perlu waktu belajar tambahan. Bisa ditambahkan nanti karena Vite dan shadcn mendukung migrasi bertahap |
| **Ant Design / Material UI** | Komponen lengkap, tabel siap pakai | Tidak dipakai agar tampilan sepenuhnya mengikuti token `DESIGN.md` lewat Tailwind dan shadcn |
| **Express + ORM sebagai API sendiri** | Logika bisnis di kode JavaScript, mudah di-debug | Perlu hosting server, cron, dan penyimpanan file sendiri. Supabase menyediakan semuanya |
| **Firebase** | Backend cepat jadi | Basis data NoSQL kurang cocok untuk data aset yang sangat relasional |
| **Next.js** (full-stack) | Frontend dan server satu proyek | Tidak butuh SSR/SEO, dan menambah konsep baru |
| **Laravel API + React** | Fitur lengkap (auth, queue, scheduler, export) | Dua bahasa. Pilih ini hanya jika sudah mahir PHP |
| **MongoDB** | Skema fleksibel | Data aset sangat relasional, SQL lebih cocok |

## 15. Tips Kerja Tanpa TypeScript

- Pakai **Zod** pada formulir untuk validasi di klien, dan andalkan **constraint database** serta pemeriksaan di fungsi SQL sebagai penentu akhir.
- Pakai **JSDoc** (komentar `/** @param ... */`) pada fungsi di `api/*.js` jika ingin autocomplete di VS Code.
- Pakai **ESLint** dengan konfigurasi bawaan Vite untuk menangkap variabel tidak terpakai dan kesalahan kode yang dapat dideteksi secara statis.
- Seragamkan nama field (`kode_aset`, `tgl_beli`) di database, respons Supabase, dan frontend agar tidak bingung.
- Konstanta status dan peran disimpan di satu file (`lib/constants.js`) dan dipakai ulang, jangan menulis string manual di banyak tempat.

## 16. Prioritas Belajar (Urutan yang Disarankan)

1. **JavaScript dasar dan modern:** `async/await`, destructuring, `map/filter`, ES Modules
2. **React dasar:** komponen, props, `useState`, `useEffect`, React Router
3. **SQL dasar dan PostgreSQL:** `select`, `join`, `group by`, constraint, transaksi
4. **Supabase:** Auth, query lewat supabase-js, RLS dan `GRANT`, Storage
5. **PL/pgSQL dasar:** menulis fungsi RPC dengan pemeriksaan hak akses dan `raise exception`
6. **Tailwind, shadcn/ui, TanStack Query, React Hook Form:** saat mulai membuat halaman CRUD

Kerjakan fitur **Must have** dulu sesuai MoSCoW di PRD, baru **Should have**.

## 17. Risiko dan Saran

| Risiko | Saran |
|---|---|
| Terlalu banyak library, waktu habis untuk setup | Mulai dengan paket inti saja (React, Router, supabase-js, Tailwind, shadcn). Tambahkan sisanya saat fiturnya dikerjakan |
| RLS salah sehingga data kosong atau terbuka | Aktifkan RLS di setiap tabel, uji dengan akun Admin, Staf TI, dan tanpa login (`API.md` bagian 16) |
| Query kosong tanpa pesan error karena RLS | Periksa dulu di Studio sebagai pengguna terkait, dan pastikan profil `is_active` |
| Jadwal tidak jalan saat proyek dijeda | Sediakan tombol `run_jobs` untuk demo |
| `service_role` bocor ke frontend | Jangan pernah memakai kunci itu di `client/`, hanya di Edge Function dan skrip lokal |
| Status aset tidak konsisten | Semua perubahan status lewat fungsi RPC (satu fungsi = satu transaksi) |
| Skema database sering berubah | Pakai migrasi sejak awal, jangan edit tabel manual di production |
| Pencarian dengan karakter khusus merusak filter `.or()` | Bersihkan input lewat helper `escapeLike` (`API.md` bagian 5.1) |
