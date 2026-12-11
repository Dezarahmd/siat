# AGENTS.md — Panduan untuk AI Coding Agent (SIAT)

Berkas ini adalah panduan kerja bagi AI coding agent (Claude Code, Codex, Cursor, dan sejenisnya) yang mengerjakan **SIAT (Sistem Informasi Pengelolaan dan Pemantauan Aset Teknologi Informasi)**. Letakkan di **root repo**. Baca seluruhnya sebelum mengubah kode.

Versi 2.3 | Status: Draft

---

## 1. Ringkasan Proyek

SIAT adalah aplikasi web untuk mencatat, mengelola, dan memantau aset TI (laptop, PC, server, perangkat jaringan, printer, lisensi software): data aset terpusat, peminjaman, pemeliharaan, dashboard pemantauan, laporan, notifikasi, dan audit log. Proyek ini adalah **tugas kuliah** yang dikerjakan satu orang yang **belum belajar TypeScript**, jadi kode harus sederhana, mudah dibaca, dan memakai pola yang konsisten.

| Lapisan | Teknologi |
|---|---|
| Frontend | React + Vite (**JavaScript**), Tailwind CSS v4, shadcn/ui, React Router, TanStack Query, React Hook Form + Zod, Recharts, lucide-react, date-fns |
| Backend | **Supabase**: PostgreSQL, Auth, Storage, RLS, fungsi SQL (RPC), pg_cron, satu Edge Function (`admin-users`). **Tidak ada server Express** |
| Peran | `ADMIN`, `STAF_TI` (hanya dua). Peminjam aset bukan pengguna sistem |

Bahasa antarmuka dan pesan ke pengguna: **Bahasa Indonesia**. Kode, nama file, nama fungsi, dan komentar teknis: boleh Inggris atau Indonesia, tetapi **ikuti nama yang sudah dipakai di dokumen** (contoh `kode_aset`, `tgl_beli`, `loan_aktif`). Nama field memakai `snake_case` di seluruh lapisan.

---

## 2. Sumber Kebenaran (Wajib Dibaca)

Seluruh keputusan ada di folder `docs/`. **Jangan menebak** bila dokumen sudah menjawab.

| Dokumen | Isi | Menjadi acuan utama untuk |
|---|---|---|
| `docs/PRD.md` | Kebutuhan, peran, FR-01 sampai FR-38, MoSCoW, kriteria penerimaan | **Apa** yang dibangun dan prioritasnya |
| `docs/TECH_STACK.md` | Pilihan teknologi, struktur proyek, setup, environment | Teknologi dan struktur folder |
| `docs/ARCHITECTURE.md` | Lapisan, RBAC, alur, scheduler, keamanan, deployment | Arsitektur dan aturan bisnis |
| `docs/DATABASE.md` | ERD, kamus data, enum, skrip SQL, RLS, fungsi, seeder | **Struktur data dan keamanan** (jika berbeda dengan dokumen lain, ini yang benar) |
| `docs/API.md` | Kontrak setiap operasi (query, RPC, Edge Function), validasi, kode error, 22 skenario uji | **Kontrak data** (jika berbeda dengan dokumen lain, ini yang benar) |
| `docs/DESIGN.md` | Token warna, tema terang dan gelap, komponen, layar, aksesibilitas | **Tampilan dan perilaku UI** |
| `docs/TASKS.md` | 102 tugas per fase, urutan, Definition of Done | **Apa yang dikerjakan berikutnya** |

**Aturan konflik:**

1. Struktur data dan keamanan: `DATABASE.md` menang. Kontrak operasi: `API.md` menang. Tampilan: `DESIGN.md` menang. Cakupan fitur: `PRD.md` menang.
2. Jika kode yang diminta bertentangan dengan dokumen, **jangan diam-diam memilih salah satu**. Beri tahu pengguna perbedaannya, usulkan perbaikan, dan perbarui dokumen terkait bila pengguna setuju (bagian 14).
3. Jika dokumen tidak menjawab suatu hal kecil, ambil keputusan yang paling sederhana, ikuti pola yang sudah ada, dan **catat asumsinya** di ringkasan akhir.

---

## 3. Struktur Repo

```text
siat/
├── AGENTS.md
├── README.md
├── docs/                         # semua dokumen perencanaan (bagian 2)
├── client/                       # React + Vite (JavaScript)
│   ├── components.json           # konfigurasi shadcn ("tsx": false)
│   └── src/
│       ├── api/                  # fungsi pemanggil Supabase per modul (assets.js, loans.js, ...)
│       ├── components/
│       │   ├── ui/               # komponen shadcn
│       │   ├── layout/           # AppShell, Sidebar, BottomNav, Header
│       │   └── shared/           # StatusBadge, LifeBadge, EmptyState, ResponsivePanel, ...
│       ├── context/              # AuthContext, ThemeContext
│       ├── features/             # auth, assets, loans, maintenances, licenses,
│       │                         # dashboard, reports, users, master, notifications
│       ├── hooks/                # useBreakpoint, useAssets, ...
│       ├── lib/                  # supabase.js, utils.js (cn), constants.js, format.js, errors.js
│       ├── routes/               # ProtectedRoute dan daftar route
│       ├── index.css             # Tailwind + token tema
│       └── main.jsx
├── supabase/
│   ├── config.jsonc
│   ├── migrations/               # skema, fungsi, RLS, jadwal (berurutan, di-commit)
│   ├── functions/admin-users/    # Edge Function (Deno)
│   ├── tests/                    # tes pgTAP
│   └── seed.sql                  # data awal
└── scripts/
    └── seed-users.js             # akun demo (service_role, tidak di-commit .env-nya)
```

---

## 4. Perintah

Jalankan dari root repo kecuali disebutkan lain. Port bawaan lokal: client `5173`, Supabase API `54321`, Postgres `54322`, Studio `54323`, Inbucket (email uji) `54324`.

| Tujuan | Perintah |
|---|---|
| Nyalakan Supabase lokal (butuh Docker) | `npx supabase start` |
| Lihat URL dan kunci lokal | `npx supabase status` |
| Matikan | `npx supabase stop` |
| Terapkan semua migrasi + seed (**menghapus data lokal**) | `npx supabase db reset` |
| Buat migrasi baru | `npx supabase migration new <nama_perubahan>` |
| Buat akun demo | `node scripts/seed-users.js` (butuh `scripts/.env`) |
| Tes database (pgTAP) | `npx supabase test db` |
| Jalankan Edge Function lokal | `npx supabase functions serve admin-users` |
| Deploy Edge Function | `npx supabase functions deploy admin-users` |
| Hubungkan ke proyek cloud | `npx supabase link --project-ref <ref>` |
| Terapkan migrasi ke cloud | `npx supabase db push` |
| Dump skema atau data | `npx supabase db dump -f <berkas>.sql` |
| Install dependensi client | `cd client && npm install` |
| Jalankan client (dev) | `cd client && npm run dev` |
| Tambah komponen shadcn | `cd client && npx shadcn@latest add <komponen>` |
| Lint client | `cd client && npm run lint` |
| Format source code client | `cd client && npm run format` |
| Periksa format tanpa mengubah berkas | `cd client && npm run format:check` |
| Build client | `cd client && npm run build` |

ESLint menggunakan konfigurasi bawaan Vite. Prettier menggunakan pengaturan bawaan dengan `prettier-plugin-tailwindcss` untuk pengurutan utility class Tailwind CSS v4. Skrip `format` dan `format:check` dibatasi pada `client/src/` agar tidak memformat ulang dokumentasi, environment files, dan konfigurasi proyek secara tidak sengaja.

Akun seed untuk pengujian (password `Password123!`): `admin@siat.test` (Admin), `staf1@siat.test` dan `staf2@siat.test` (Staf TI). Password ini **hanya untuk development**.

**Sebelum menyatakan pekerjaan selesai**, jalankan lint dan tes yang relevan (`supabase test db` untuk perubahan database). Jika tidak bisa menjalankannya (misal Docker tidak aktif), katakan dengan jelas apa yang belum diuji.

---

## 5. Cara Bekerja

### Prinsip Default-First Development (PC-004)

- **Official defaults.** Utamakan konfigurasi bawaan resmi framework, library, dan development tools.
- **Minimal configuration.** Tambahkan konfigurasi hanya jika diperlukan untuk memenuhi kebutuhan SIAT.
- **Minimal dependencies.** Hindari dependensi tambahan yang tidak memberikan manfaat nyata bagi proyek.
- **Compatibility dan stability.** Gunakan versi yang kompatibel dan masih didukung. Jangan melakukan downgrade ke versi yang tidak lagi didukung hanya untuk memaksakan kompatibilitas plugin tambahan.
- **Security dan business rules.** Konfigurasi bawaan tidak boleh mengesampingkan keamanan, aksesibilitas, business rules, dan kebutuhan SIAT.
- **Maintainability.** Prioritaskan kode sederhana, konsisten, mudah dibaca, dan mudah dipelihara.
- **Pengecualian.** Jika konfigurasi bawaan tidak memenuhi kebutuhan SIAT, jelaskan alasan teknis, dampak, dan alternatifnya sebelum melakukan perubahan. Perubahan yang memengaruhi scope, arsitektur, tech stack, atau kontrak harus mendapat persetujuan terlebih dahulu.

1. **Pilih tugas dari `docs/TASKS.md`** (ID seperti `T4.2`). Kerjakan sesuai urutan fase; jangan melompat ke fase yang bergantung pada fase belum selesai.
2. **Baca bagian dokumen yang dirujuk** tugas itu (kolom `Ref`) sebelum menulis kode.
3. **Kerjakan per irisan vertikal**: migrasi SQL (tabel, fungsi, RLS, grant), tes database, fungsi `api/*.js` dan hook, halaman UI. Selesaikan satu fitur dari ujung ke ujung.
4. **Perubahan kecil dan terfokus.** Satu tugas, satu perubahan yang bisa ditinjau. Jangan merapikan atau memformat ulang berkas yang tidak terkait.
5. **Penuhi Definition of Done** (`TASKS.md` bagian 3) sebelum menandai tugas selesai. Centang kotak tugas di `TASKS.md` hanya setelah benar-benar lolos.
6. **Jangan memperluas cakupan.** Fitur di `DESIGN.md` bagian 16 (tanda tangan digital, SLA tiket, indeks kesehatan, antrean offline, login Google, peran tambahan, dst) **tidak boleh dikerjakan** kecuali pengguna memintanya dan dokumen diperluas lebih dulu.
7. **Prioritas MoSCoW** di `PRD.md` bagian 12 menentukan urutan: Must dulu, lalu Should, lalu Could.

---

## 6. Aturan Database dan Backend (Supabase)

Aturan bisnis dan keamanan berada di **database**, bukan di React. Browser harus dianggap tidak tepercaya.

### 6.1 Pembagian Cara Akses

| Jenis operasi | Cara |
|---|---|
| Baca daftar dan detail, CRUD data master dan lisensi, tambah dan ubah aset | Query tabel (`supabase.from(...)`), dilindungi RLS dan `GRANT` per kolom |
| Mengubah status aset dan transaksi (peminjaman, pengembalian, pemeliharaan, perpindahan, hapus aset, import) | **RPC** (`supabase.rpc(...)`): satu fungsi = satu transaksi |
| Dashboard dan laporan | RPC baca (`monitoring_*`, `report_*`) |
| Akun pengguna (buat, ubah, nonaktifkan, reset password) | Edge Function `admin-users` (butuh `service_role`) |
| Foto aset | Supabase Storage, bucket `asset-photos` |

### 6.2 Aturan Wajib

1. **Semua perubahan skema lewat berkas migrasi** (`supabase migration new`). Jangan mengubah tabel lewat Studio di proyek cloud. Jangan mengedit migrasi yang sudah diterapkan; buat migrasi baru.
2. **Tabel baru wajib mengikuti urutan:** `enable row level security`, `revoke all` dari `anon` dan `authenticated`, `grant` eksplisit (per kolom bila perlu), lalu `create policy`. Tabel tanpa langkah ini dianggap bug keamanan.
3. **Status aset hanya berubah lewat RPC.** Kolom `status`, `kode_aset`, `location_id` (setelah dibuat), `pj_nama` (setelah dibuat), dan `deleted_at` **tidak** boleh di-grant untuk insert atau update dari klien. Jangan menambahkannya ke `grant update (...)`.
4. **Setiap fungsi RPC wajib:**
   - `language plpgsql security definer set search_path = ''`, dengan semua nama objek ditulis lengkap (`public.assets`).
   - Memeriksa hak akses di baris pertama (`public.is_active_staff()` atau `public.is_admin()`), mengembalikan `PT403` bila gagal.
   - Mengunci baris yang diubah dengan `select ... for update`.
   - Melempar kesalahan dengan `raise exception '<pesan bahasa Indonesia>' using errcode = 'PT400' | 'PT403' | 'PT404' | 'PT409'`.
   - Menulis audit lewat `public.write_audit(...)` dan notifikasi (bila diwajibkan) lewat `public.notify_staff(...)`.
   - `revoke execute ... from public, anon` lalu `grant execute ... to authenticated`. Fungsi internal (`write_audit`, `notify_staff`, `job_*`) **tidak** di-grant ke klien.
5. **Audit log:** RPC memanggil `write_audit`. Insert, update, dan delete langsung pada `assets`, data master, dan `licenses` dicatat trigger. Jangan menulis audit ganda. `audit_logs` bersifat **append-only**: tidak ada hak ubah atau hapus bagi klien.
6. **Notifikasi dari job** wajib memakai `dedup_key` (pola di `DATABASE.md` bagian 8) agar job idempotent.
7. **Aset aktif = `deleted_at is null`.** Semua query daftar dan detail aset di frontend menambahkan filter ini lewat satu helper. Hapus aset adalah **soft delete** lewat RPC `delete_asset` (isi `deleted_at` dan status `DIHAPUS`).
8. **Enum dan konstanta** (peran, status, kondisi) diambil dari `lib/constants.js`. Jangan menulis string status manual di banyak tempat.
9. **Paginasi:** `page` (default 1), `limit` (default 10, maks. 100), `sort_by` dari daftar putih, `order`. Gunakan `.range()` dan `{ count: 'exact' }`.
10. **Tanggal:** kolom `date` dikirim dan diterima sebagai `YYYY-MM-DD`. Di SQL pakai `public.today_wib()`, **bukan** `current_date` (UTC). Di JavaScript, bandingkan "hari ini" dengan zona Asia/Jakarta.
11. **Pencarian teks:** bersihkan input lewat `escapeLike` sebelum masuk filter `.or(...)` agar karakter `, ( ) "` tidak merusak filter.
12. **Jangan menulis SQL dinamis yang menggabungkan string** di dalam fungsi. Gunakan variabel dan parameter.
13. **Kunci `service_role` hanya** di Edge Function dan `scripts/.env`. Tidak pernah di `client/`, Git, atau log.
14. **Seeder idempotent** dan memakai tanggal relatif (`current_date + n`) agar data demo tetap relevan. Aset `DIPINJAM` wajib punya peminjaman aktif.

### 6.3 Contoh Kerangka Fungsi RPC

```sql
create or replace function public.contoh_aksi(p_id integer, p_catatan text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_asset public.assets;
begin
  if not public.is_active_staff() then
    raise exception 'Tidak punya akses' using errcode = 'PT403';
  end if;

  select * into v_asset from public.assets where id = p_id and deleted_at is null for update;
  if not found then
    raise exception 'Aset tidak ditemukan' using errcode = 'PT404';
  end if;
  if v_asset.status <> 'TERSEDIA' then
    raise exception 'Aset tidak tersedia' using errcode = 'PT409';
  end if;

  update public.assets set status = 'DALAM_PERBAIKAN' where id = p_id;
  perform public.write_audit('CONTOH_AKSI', 'assets', p_id::text, jsonb_build_object('catatan', p_catatan));

  return jsonb_build_object('asset', jsonb_build_object('id', p_id, 'status', 'DALAM_PERBAIKAN'));
end $$;

revoke execute on function public.contoh_aksi(integer, text) from public, anon;
grant  execute on function public.contoh_aksi(integer, text) to authenticated;
```

Contoh lengkap yang sebenarnya (`create_loan`, `return_loan`) ada di `DATABASE.md` bagian 9.3 dan 9.4.

---

## 7. Aturan Frontend

1. **JavaScript (`.jsx`), bukan TypeScript.** Jangan menambahkan TypeScript, `.tsx`, atau tipe.
2. **Komponen UI: shadcn/ui di atas Tailwind CSS.** Jangan menambahkan Ant Design, Material UI, atau pustaka UI besar lain. Ikon dari `lucide-react`. **Dilarang emoji sebagai ikon UI.** Komponen shadcn ditambahkan dengan `npx shadcn@latest add` dan boleh diubah (kode ada di repo).
3. **Warna lewat token.** Jangan menulis hex mentah di komponen, dan jangan menulis `dark:` dengan warna manual. Pakai kelas token (`bg-card`, `text-ink-secondary`, `bg-st-tersedia-bg`) atau `var(--nama)` dari `index.css`. Nilai token ada di `DESIGN.md` bagian 3.
4. **Terang dan gelap setara.** Semua lewat token yang otomatis berganti dengan kelas `dark`. Periksa tampilan di kedua tema.
5. **Mobile-first.** Rancang untuk 360px dulu (`sm:` untuk 640px, `lg:` untuk 1024px). Daftar data: **tabel di desktop, kartu di mobile** (satu sumber data, dua presentasi lewat `useBreakpoint`). Filter di mobile berupa drawer bawah. Tidak boleh ada scroll horizontal pada halaman.
6. **Target sentuh minimal 44px** (`pointer-coarse:h-11`), jarak minimal 8px. Input mobile berukuran font 16px.
7. **Akses data hanya lewat `api/*.js` dan hook TanStack Query.** Komponen halaman tidak memanggil `supabase` langsung. Setiap fungsi `api/*.js` memeriksa `error` dan melempar `toAppError(error)`. Setelah aksi tulis, invalidasi query terkait.
8. **Setiap layar punya state:** loading (skeleton), kosong, error (dengan "Coba lagi"), offline (banner), dan disabled dengan alasan. Pola di `DESIGN.md` bagian 9.
9. **Status dan kondisi selalu ikon + label + warna** lewat `StatusBadge`. Jangan membuat badge sendiri. Persen umur ekonomis lewat `LifeBadge`. Kelas Tailwind pada peta badge ditulis utuh, tidak disusun dinamis.
10. **Form:** React Hook Form + Zod + komponen `Form` shadcn. Label selalu terlihat, validasi inline, pesan error bahasa Indonesia. Validasi klien hanya kenyamanan; **database tetap penentu**. Pesan `PT###` ditampilkan apa adanya. Error `errors[]` dari Edge Function dipetakan ke field (`form.setError`).
11. **Aksi destruktif wajib konfirmasi** (`AlertDialog`) yang menyebut objeknya (contoh "Hapus Laptop Dell Latitude 5440 (AST-2026-0142)?"). Fokus awal di tombol Batal.
12. **Rute dan parameter URL** mengikuti `ARCHITECTURE.md` bagian 3.3 dan `DESIGN.md` bagian 13. Nama query string sama dengan nama parameter di `API.md` (`?category_id=2&status=TERSEDIA`). Filter, tab, dan halaman tersimpan di URL.
13. **Hak akses di UI hanya kenyamanan.** Sembunyikan menu dan tombol sesuai peran (Admin dan Staf TI), tetapi jangan menganggapnya sebagai keamanan. Peran dibaca dari tabel `profiles`.
14. **Aksesibilitas (WCAG 2.1 AA):** fokus terlihat, navigasi keyboard, `aria-label` pada tombol ikon, `aria-live` untuk notifikasi, skip link, `prefers-reduced-motion`. Daftar lengkap di `DESIGN.md` bagian 10. Setelah `shadcn add`, selaraskan cincin fokus (cincin penuh, bukan transparan) dan tinggi kontrol sesuai `DESIGN.md` bagian 2.
15. **Format:** tanggal dengan date-fns locale `id` (`2 Des 2026`), uang dengan `Intl.NumberFormat('id-ID')` (`Rp 1.250.000`). Kirim tanggal ke database sebagai `YYYY-MM-DD`.
16. **Performa:** lazy load per route; muat Recharts, `html5-qrcode`, `exceljs`, dan `jspdf` hanya di halaman yang memakainya (impor dinamis); impor ikon satu per satu.
17. **Polling notifikasi** tiap 30 detik, berhenti saat tab tidak aktif. Supabase Realtime hanya jika tugas T10.5 dikerjakan.
18. **Sesi:** logout otomatis setelah 30 menit tidak aktif. Periksa ulang `is_active` profil saat tab aktif kembali.

---

## 8. Aturan Skema dan Penamaan

1. **`DATABASE.md` bagian 7 adalah skema yang berlaku.** Perubahan skema: ubah `DATABASE.md` dahulu, lalu berkas migrasi baru, lalu `supabase db reset` untuk memverifikasi.
2. **Penamaan:** tabel `snake_case` jamak (`assets`), kolom `snake_case` (`kode_aset`), tipe enum `snake_case` (`asset_status`), nilai enum `UPPER_SNAKE` (`DALAM_PERBAIKAN`). Nama yang sama dipakai di SQL, respons Supabase, dan kode React.
3. **Relasi ke data master memakai `on delete restrict`.** Master yang sudah dipakai dinonaktifkan (`is_active = false`), bukan dihapus.
4. **Enum** harus sama persis dengan `DATABASE.md` bagian 3: `app_role`, `asset_status`, `asset_condition`, `loan_status`, `maintenance_type`, `maintenance_status`, `maintenance_result`.
5. **Peminjam dan penanggung jawab aset adalah teks** (`peminjam_nama`, `pj_nama`), bukan akun. Jangan membuat relasi ke `profiles` untuk keduanya.
6. **Password tidak ada di tabel aplikasi.** Password hanya di Supabase Auth.

---

## 9. Aturan Bisnis Inti (Ringkasan)

Rincian lengkap: `ARCHITECTURE.md` bagian 6, `API.md` bagian 5 sampai 7.

**Status aset:** `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, `DIHAPUS`. **Kondisi:** `BAIK`, `CUKUP`, `RUSAK_RINGAN`, `RUSAK_BERAT`.

**Status peminjaman:** `BERJALAN`, `TERLAMBAT`, `DIKEMBALIKAN`. **Jenis pemeliharaan:** `KOREKTIF`, `PREVENTIF`. **Status pemeliharaan:** `DIJADWALKAN`, `DILAPORKAN`, `PROSES`, `SELESAI`, `DIBATALKAN`. **Hasil pemeliharaan:** `BERHASIL`, `GAGAL`.

| Peristiwa | Hasil |
|---|---|
| Catat peminjaman (`create_loan`) | Aset harus `TERSEDIA`; `p_peminjam_nama` wajib; `p_tgl_rencana_kembali` pada atau setelah tanggal pinjam. Satu transaksi: loan `BERJALAN`, aset `DIPINJAM`, `pj_nama` = peminjam. 409 jika aset tidak tersedia. Tidak ada pengajuan dan persetujuan |
| Kembalikan (`return_loan`, hanya `BERJALAN` atau `TERLAMBAT`) | `p_kondisi_kembali` wajib. `pj_nama` dikosongkan. `BAIK` atau `CUKUP`: aset `TERSEDIA`. `RUSAK_RINGAN` atau `RUSAK_BERAT`: aset `DALAM_PERBAIKAN` dan **tiket `KOREKTIF` dibuat otomatis** |
| Catat kerusakan (`create_maintenance`, `KOREKTIF`) | Tiket `DILAPORKAN` dengan `pelapor_nama`. Status aset **belum** berubah |
| Jadwal servis berkala (`PREVENTIF`) | Status `DIJADWALKAN`, `p_jadwal_berikutnya` wajib |
| Mulai perbaikan (`start_maintenance`) | Dari `DILAPORKAN` atau `DIJADWALKAN`. Pemeliharaan `PROSES`, aset `DALAM_PERBAIKAN`. Ditolak jika aset `DIPINJAM` |
| Selesai perbaikan (`complete_maintenance`) | `PROSES` ke `SELESAI`. `BERHASIL`: aset `TERSEDIA`. `GAGAL`: aset `RUSAK`. Bisa membuat jadwal berkala baru |
| Batalkan (`cancel_maintenance`) | Hanya `DILAPORKAN` atau `DIJADWALKAN`. Aset `DALAM_PERBAIKAN` tanpa tiket terbuka lain kembali `TERSEDIA` |
| Hapus aset (`delete_asset`) | **Hanya Admin**, hanya jika `TERSEDIA` atau `RUSAK`. Soft delete |
| Pindahkan aset (`transfer_asset`) | Admin dan Staf TI. Ditolak jika `DIPINJAM` atau `DIHAPUS`. Menulis `asset_transfers` |
| Kode aset | `AST-{tahun}-{4 digit}`, dibuat trigger dengan `asset_counters` |
| Lisensi | `seat_terpakai` tidak boleh melebihi `jumlah_seat` (constraint) |
| Peminjaman lewat jatuh tempo | Job harian `markOverdueLoans` mengubah `BERJALAN` menjadi `TERLAMBAT` |
| Mendekati akhir masa pakai | `umur / umur_ekonomis_tahun` mencapai 90% atau lebih |

**Peran singkat:** Admin (akses penuh: semua hak Staf TI, ditambah kelola pengguna, hapus aset, audit log, jalankan job). Staf TI (kelola aset, master, lisensi, peminjaman, pemeliharaan; lihat dashboard dan laporan; terima notifikasi). Matriks penuh: `API.md` bagian 14.

---

## 10. Keamanan

- **Sesi Supabase Auth** (access token 1 jam, refresh otomatis, disimpan oleh `supabase-js`). Tidak menyimpan token sendiri di tempat lain. Hindari XSS: jangan memakai `dangerouslySetInnerHTML` untuk input pengguna.
- **Password** dikelola Supabase Auth. Tidak pernah ada di tabel aplikasi, respons, log, atau `detail` audit.
- **Pesan login gagal selalu sama** untuk email tidak ditemukan dan password salah.
- **Rate limit login** memakai batas bawaan Supabase Auth (UI menangani 429).
- **Sign-up mandiri dimatikan.** Akun hanya dibuat Admin lewat Edge Function.
- **RLS aktif di semua tabel**, hak `anon` dicabut, `GRANT` per kolom. Jangan melonggarkan kebijakan untuk "mempermudah" pengujian.
- **Pengguna nonaktif** (`is_active = false`) ditolak oleh RLS dan RPC; Edge Function juga mem-ban akun Auth.
- **Upload:** bucket membatasi MIME (jpg, png) dan ukuran (2 MB); klien juga memvalidasi dan mengacak nama berkas.
- **Rahasia:** `.env*` tidak di-commit; sediakan `.env.example`. Di `client/` hanya `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
- **SQL injection:** PostgREST berparameter; jangan menggabungkan string di fungsi. **XSS:** React meng-escape output.
- Selalu periksa ulang peran di database; jangan percaya peran dari klien.

---

## 11. Pengujian

- **Tes database** dengan pgTAP (`supabase test db`): RLS, grant kolom, RPC, trigger, constraint, job idempotent. Tulis tes bersamaan dengan fitur, bukan di akhir.
- **Tes unit frontend** (Vitest) untuk `hitungUmur`, `escapeLike`, `toAppError`, dan format.
- **22 skenario wajib** ada di `API.md` bagian 16 (login salah, rate limit, akses anonim, Edge Function ditolak untuk Staf TI, kode aset, kolom terlarang, peminjaman, pencatatan bersamaan, pengembalian rusak dan baik, perbaikan, hapus aset, master terpakai, seat lisensi, garansi 30 hari, job idempotent, ekspor sesuai filter, pengguna nonaktif, audit log hanya Admin). Pastikan skenario yang relevan lolos sebelum menutup tugas.
- **Uji manual per peran** (akun Admin dan Staf TI) dan di dua tema serta lebar 360px dan 1280px.
- **Aksesibilitas:** jalankan ESLint bawaan Vite, cek keyboard dan fokus pada form dan dialog baru, serta lakukan pengujian axe dan pembaca layar sesuai `DESIGN.md`. Penggunaan `eslint-plugin-jsx-a11y` ditunda (PC-004) sampai tersedia versi yang kompatibel dengan ESLint yang masih didukung. Penundaan plugin tidak mengurangi standar aksesibilitas SIAT.
- Jangan menghapus atau melemahkan tes agar lulus. Jika tes salah, jelaskan alasannya dan perbaiki.

---

## 12. Git dan Commit

| Hal | Aturan |
|---|---|
| Branch | `main` stabil; satu branch per fitur (`feature/assets`, `feature/loans`) |
| Commit | Pola `jenis: ringkasan`, contoh `feat: tambah rpc create_loan`, `fix: tolak aset dipinjam saat dipindahkan`, `docs: sinkronkan enum status pemeliharaan` |
| Ukuran | Kecil dan terfokus; satu tugas per commit atau per rangkaian commit |
| Jangan di-commit | `.env*`, `scripts/.env`, `node_modules`, berkas build, kredensial, `supabase/.temp` |
| Migrasi | Ikut di-commit (`supabase/migrations`) |
| Sebelum commit | Lint bersih, tes relevan lulus |

Jangan melakukan `git push --force`, mengubah riwayat, atau menghapus branch tanpa diminta.

---

## 13. Yang Tidak Boleh Dilakukan

- Menambahkan **TypeScript**, Ant Design, Material UI, Redux, atau pustaka besar lain tanpa persetujuan. Tambah dependensi hanya jika diperlukan tugas dan sebutkan alasannya.
- Menambahkan **server aplikasi sendiri** (Express, NestJS, dan sejenisnya) atau ORM terpisah, atau mengganti stack (misal ke Next.js, Firebase, MongoDB).
- Menambahkan peran selain `ADMIN` dan `STAF_TI`, akun login untuk peminjam, atau alur pengajuan dan persetujuan, tanpa memperluas dokumen lebih dulu.
- Mengubah nama enum, nilai status, atau nama field tanpa memperbarui `DATABASE.md`, `API.md`, `DESIGN.md`, dan `lib/constants.js` sekaligus.
- Mengubah status aset lewat update langsung di luar fungsi RPC, atau men-grant kolom `status`, `kode_aset`, `location_id`, `pj_nama`, `deleted_at` ke klien.
- Membuat tabel tanpa RLS, atau fungsi `security definer` tanpa `set search_path = ''` dan pemeriksaan peran.
- Menaruh logika bisnis di komponen React atau di `api/*.js`. Logika bisnis ada di fungsi SQL.
- Memakai `service_role` di `client/`, atau menaruh kunci rahasia di kode, Git, atau log.
- Mengirim `password` atau rahasia di respons, log, atau audit log.
- Menulis hex mentah, `dark:` dengan warna manual, emoji sebagai ikon, atau warna sebagai satu-satunya penanda status.
- Mengerjakan fitur di luar cakupan (`DESIGN.md` bagian 16, `PRD.md` "Won't have": monitoring jaringan real-time, aplikasi mobile native, integrasi ERP).
- Menjalankan perintah destruktif (`supabase db reset`, `DROP`, menghapus data) pada proyek cloud atau data yang bukan milik lingkungan development.
- Mengubah berkas di `docs/` secara sepihak (lihat bagian 14).
- Menandai tugas selesai padahal belum diuji.

---

## 14. Menyinkronkan Dokumen

Dokumen proyek saling bergantung. Jika sebuah perubahan kode memengaruhi kontrak, **perbarui dokumen terkait di commit yang sama** dan naikkan nomor versinya.

| Jika mengubah | Perbarui juga |
|---|---|
| Tabel atau kolom | `DATABASE.md` (kamus data, skrip SQL, ERD, grant dan RLS), `PRD.md` bagian 9, `ARCHITECTURE.md` bagian 5, seeder, migrasi |
| Enum atau nama status | `DATABASE.md` bagian 3 dan skrip, `API.md` bagian 1.5, `ARCHITECTURE.md` bagian 5, `DESIGN.md` bagian 3.5 dan `StatusBadge`, `lib/constants.js` |
| Fungsi RPC, query, atau Edge Function (parameter, hasil, aturan) | `API.md`, `ARCHITECTURE.md` bagian 8, `DESIGN.md` bagian 13, tes |
| Layar atau rute | `DESIGN.md` bagian 13, `ARCHITECTURE.md` bagian 3.3 |
| Hak akses per peran | `API.md` bagian 14 dan bagian operasi, `ARCHITECTURE.md` bagian 7.3, `DESIGN.md` bagian 11 dan 7.3, kebijakan RLS di `DATABASE.md` 9.7 |
| Token warna atau tema | `DESIGN.md` bagian 3 (nilai dan kontras), `index.css` |
| Cakupan fitur atau prioritas | `PRD.md` (FR dan MoSCoW), `TASKS.md` (tugas dan ketertelusuran) |
| Teknologi atau dependensi | `TECH_STACK.md`, berkas ini (bagian 1 dan 13) |
| Tugas selesai atau berubah | `TASKS.md` (centang tugas dan pelacak progres) |

Jika perubahan yang diminta mengharuskan **mengubah keputusan di dokumen** (bukan sekadar mengikuti), minta konfirmasi pengguna lebih dulu.

---

## 15. Cara Berkomunikasi dengan Pengguna

- Balas dalam **Bahasa Indonesia**, santai tetapi jelas. Pengguna masih belajar, jadi jelaskan **mengapa** sebuah pendekatan dipilih, singkat saja, terutama untuk konsep baru (RLS, `security definer`, transaksi dalam fungsi, TanStack Query).
- Di akhir tiap tugas, laporkan: **tugas apa (ID `TASKS.md`)**, **berkas yang diubah**, **cara menjalankan atau mengujinya**, **yang belum diuji**, dan **asumsi** yang diambil.
- Jika instruksi ambigu atau bertentangan dengan dokumen, **tanyakan satu pertanyaan yang jelas** sebelum menulis banyak kode.
- Jangan membuat berkas dokumentasi tambahan yang tidak diminta.
- Ingatkan bila ada risiko yang sudah tercatat (proyek Supabase gratis yang dijeda sehingga jadwal tidak jalan, RLS yang membuat data tampil kosong tanpa error, kunci `service_role`).

---

## 16. Jebakan yang Sudah Diketahui

| Jebakan | Penanganan |
|---|---|
| Query kosong tanpa error karena RLS | Periksa bahwa pengguna login, profil `is_active`, dan kebijakan SELECT tabel itu ada. Uji di Studio sebagai pengguna terkait |
| Update dari klien ditolak `42501` | Kolom tidak di-grant. Jika memang perubahan itu sah, lewatkan lewat RPC, jangan melonggarkan grant |
| Fungsi `security definer` tidak menemukan tabel | `search_path = ''` mengharuskan nama lengkap `public.nama_tabel` dan `public.nama_fungsi` |
| Fungsi baru bisa dipanggil `anon` | Default Postgres memberi `execute` ke `public`. Selalu `revoke ... from public, anon` lalu `grant ... to authenticated` |
| Tanggal bergeser satu hari | Kolom `date` adalah string `YYYY-MM-DD`; jangan lewat `new Date(...)` tanpa zona. Di SQL pakai `today_wib()` |
| `pg_cron` memakai UTC | Jam WIB dikurangi 7 jam saat mendaftarkan jadwal |
| Job tidak jalan saat proyek gratis dijeda | Pulihkan proyek sebelum demo dan sediakan `run_jobs` |
| Filter `.or()` rusak karena input pencarian | Bersihkan lewat `escapeLike` |
| Embed relasi ganda ke tabel yang sama (`locations` pada `asset_transfers`) ambigu | Sebut kolom FK: `locations!from_location_id(...)` |
| Hasil `count` dari RPC berupa string | Gunakan `jsonb_build_object`; angka `bigint` kecil tampil sebagai number di JSON |
| Refresh pada rute SPA (`/assets/12`) menghasilkan 404 di hosting | Tambahkan aturan rewrite ke `index.html` |
| Edge Function gagal memverifikasi pemanggil | Pastikan header `Authorization` diteruskan oleh `supabase.functions.invoke` dan CORS menangani `OPTIONS` |
| Input kecil di iOS memperbesar halaman | Font input 16px di mobile (`text-base sm:text-sm`) |
| Kedip tema saat muat | Skrip anti-kedip di `index.html` sebelum CSS |
| Chart hanya mengandalkan warna | Tambahkan legenda, label langsung, dan tombol "Lihat sebagai tabel" |
| Cincin fokus shadcn terlalu pudar | Ganti `ring-ring/50` menjadi cincin penuh sesuai `DESIGN.md` bagian 2 |
| Kelas Tailwind dinamis tidak ter-generate | Tulis nama kelas utuh dalam peta, jangan menyusunnya dengan template string |

---

## 17. Daftar Periksa Cepat Sebelum Menyerahkan Pekerjaan

- [ ] Sesuai tugas di `TASKS.md` dan dokumen rujukannya
- [ ] Operasi mengikuti `API.md` (nama RPC, parameter, kode error, bentuk hasil)
- [ ] Hak akses ditegakkan di database (RLS, grant, pemeriksaan di fungsi), bukan hanya UI
- [ ] Perubahan multi-tabel berada dalam satu fungsi RPC; audit log dan notifikasi ditulis
- [ ] Tabel atau fungsi baru: RLS, revoke, grant, `search_path = ''` sudah benar
- [ ] Tidak ada `password`, `service_role`, atau rahasia di kode, respons, dan log
- [ ] UI memakai token, `StatusBadge`, state lengkap, aman di 360px dan dua tema
- [ ] Lint bersih dan tes relevan lulus (atau dijelaskan mengapa belum)
- [ ] Dokumen terkait diperbarui bila ada perubahan kontrak (bagian 14)
- [ ] Ringkasan akhir memuat berkas yang diubah, cara uji, dan asumsi
