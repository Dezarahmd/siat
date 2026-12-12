# TASKS: SIAT (Sistem Informasi Aset TI)

Daftar tugas implementasi SIAT, disusun dari `PRD.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, dan `DESIGN.md`.

Versi 2.5 | Status: Draft

> **Dokumen terkait:** `PRD.md` (kebutuhan dan prioritas), `TECH_STACK.md` (setup), `ARCHITECTURE.md` (urutan pengerjaan bagian 19), `DATABASE.md` (skema, RLS, fungsi, dan seeder), `API.md` (kontrak data dan 22 skenario uji), `DESIGN.md` (antarmuka), `AGENTS.md` (aturan kerja bagi AI coding agent).

## Daftar Isi

1. [Cara Memakai Dokumen Ini](#1-cara-memakai-dokumen-ini)
2. [Peta Jalan](#2-peta-jalan)
3. [Definition of Done](#3-definition-of-done)
4. [Fase 0: Persiapan dan Setup](#fase-0-persiapan-dan-setup)
5. [Fase 1: Fondasi Database dan Keamanan](#fase-1-fondasi-database-dan-keamanan)
6. [Fase 2: Fondasi Frontend](#fase-2-fondasi-frontend)
7. [Fase 3: Pengguna dan Data Master](#fase-3-pengguna-dan-data-master)
8. [Fase 4: Manajemen Aset](#fase-4-manajemen-aset)
9. [Fase 5: Peminjaman](#fase-5-peminjaman)
10. [Fase 6: Pemeliharaan](#fase-6-pemeliharaan)
11. [Fase 7: Pemantauan, Dashboard, dan Lisensi](#fase-7-pemantauan-dashboard-dan-lisensi)
12. [Fase 8: Laporan](#fase-8-laporan)
13. [Fase 9: Notifikasi, Scheduler, dan Audit Log](#fase-9-notifikasi-scheduler-dan-audit-log)
14. [Fase 10: Fitur Opsional](#fase-10-fitur-opsional)
15. [Fase 11: Pengujian dan Perbaikan](#fase-11-pengujian-dan-perbaikan)
16. [Fase 12: Deploy, Dokumentasi, dan Demo](#fase-12-deploy-dokumentasi-dan-demo)
17. [Ketertelusuran Kebutuhan (FR ke Tugas)](#17-ketertelusuran-kebutuhan-fr-ke-tugas)
18. [Jika Waktu Mepet](#18-jika-waktu-mepet)
19. [Alur Git dan Konvensi Kerja](#19-alur-git-dan-konvensi-kerja)
20. [Pelacak Progres](#20-pelacak-progres)

---

## 1. Cara Memakai Dokumen Ini

**Format tugas**

```
- [ ] T4.2 [M] [L] Judul tugas
      Ref: FR-11 · API 5.1 · DESIGN 7.4
      Selesai jika: kriteria yang bisa dicek
```

| Penanda | Arti |
|---|---|
| `[M]` | **Must have** (wajib, PRD bagian 12) |
| `[S]` | **Should have** |
| `[C]` | **Could have** |
| `[S]` pada ukuran | Kecil, sampai sekitar 2 jam |
| `[M]` pada ukuran | Sedang, sekitar 2 sampai 6 jam |
| `[L]` pada ukuran | Besar, sekitar 6 sampai 12 jam. Pecah lagi jika lebih dari itu |

Ukuran adalah perkiraan kasar untuk satu orang yang sudah paham dasar JavaScript dan React. Tambahkan waktu belajar untuk SQL, RLS, dan PL/pgSQL jika masih baru (lihat `TECH_STACK.md` bagian 16).

**Cara kerja per fitur (vertical slice)**

Selesaikan satu fitur dari ujung ke ujung sebelum pindah ke fitur lain:

1. Migrasi SQL (tabel, fungsi RPC, RLS, grant) dan `supabase db reset`
2. Tes pgTAP atau uji manual lewat Studio dan curl
3. Fungsi `api/*.js` dan hook TanStack Query
4. Halaman dan komponen UI (mobile dulu, lalu desktop)
5. Uji manual di kedua tema dan per peran (Admin dan Staf TI)

**Aturan penting:** audit log ditulis oleh trigger atau fungsi `write_audit` (T1.2 dan T1.4), dan notifikasi lewat `notify_staff`. Dua helper itu dibuat sejak awal dan **dipanggil di setiap fungsi RPC** yang mengubah data, supaya audit log dan notifikasi tidak perlu ditambal belakangan.

---

## 2. Peta Jalan

| Fase | Isi | Prioritas | Milestone PRD | Perkiraan |
|---|---|---|---|---|
| 0 | Persiapan dan setup | Must | 1. Analisis, 2. Desain | 2 hari |
| 1 | Fondasi database dan keamanan (skema, RLS, trigger, seed) | Must | 3. Implementasi inti | 4 hari |
| 2 | Fondasi frontend (tema, shell, login) | Must | 3. Implementasi inti | 3 hari |
| 3 | Pengguna dan data master | Must | 3. Implementasi inti | 2 hari |
| 4 | Manajemen aset | Must | 3. Implementasi inti | 5 hari |
| 5 | Peminjaman | Must | 4. Implementasi lanjutan | 3 hari |
| 6 | Pemeliharaan | Must | 4. Implementasi lanjutan | 3 hari |
| 7 | Pemantauan, dashboard, lisensi | Must dan Should | 5. Dashboard dan laporan | 4 hari |
| 8 | Laporan | Must dan Should | 5. Dashboard dan laporan | 3 hari |
| 9 | Notifikasi, scheduler, audit log | Should | 4. dan 5. | 3 hari |
| 10 | Fitur opsional (import, email, stock opname, realtime) | Could | 5. | 3 hari |
| 11 | Pengujian dan perbaikan | Must | 6. Pengujian | 4 hari |
| 12 | Deploy, dokumentasi, demo | Must | 7. Dokumentasi dan presentasi | 3 hari |

Total sekitar 42 hari kerja (asumsi 4 sampai 5 jam efektif per hari, satu orang). Fase 10 bisa dilewati tanpa mengganggu kriteria penerimaan. Sesuaikan dengan tenggat tugas kuliah.

```mermaid
flowchart LR
    F0["0 Setup"] --> F1["1 Database dan keamanan"]
    F0 --> F2["2 Frontend dasar"]
    F1 --> F3["3 Users dan Master"]
    F2 --> F3
    F3 --> F4["4 Aset"]
    F4 --> F5["5 Peminjaman"]
    F4 --> F6["6 Pemeliharaan"]
    F5 --> F7["7 Monitoring dan Lisensi"]
    F6 --> F7
    F7 --> F8["8 Laporan"]
    F5 --> F9["9 Notifikasi dan Audit"]
    F6 --> F9
    F8 --> F11["11 Pengujian"]
    F9 --> F11
    F4 --> F10["10 Opsional"]
    F10 --> F11
    F11 --> F12["12 Deploy dan Demo"]
```

Fase 1 dan 2 bisa dikerjakan bergantian. Pengembalian rusak (T5.2) membuat tiket pemeliharaan langsung di dalam fungsi `return_loan`, sehingga Fase 5 tidak bergantung pada Fase 6.

---

## 3. Definition of Done

Sebuah tugas dianggap selesai jika **semua** poin berikut terpenuhi:

- [ ] Fitur berjalan sesuai `API.md` (kontrak) dan `DESIGN.md` (tampilan)
- [ ] Aturan validasi ada di database (constraint, trigger, atau fungsi) dan pesan error berbahasa Indonesia; form klien (Zod) hanya pelengkap
- [ ] Hak akses ditegakkan di database (RLS, `GRANT`, atau pemeriksaan di fungsi), bukan hanya disembunyikan di UI
- [ ] Tabel baru: RLS aktif, hak `anon` dicabut, grant eksplisit
- [ ] Perubahan multi-tabel memakai satu fungsi RPC (satu transaksi)
- [ ] Aksi penting menulis audit log, dan notifikasi dikirim bila diwajibkan
- [ ] UI punya state loading, kosong, error, dan (bila perlu) disabled
- [ ] Tampilan dicek di lebar 360px dan 1280px, tema terang dan gelap
- [ ] Tidak ada error di console, dan `npm run lint` bersih
- [ ] Perubahan skema masuk berkas migrasi baru dan `supabase db reset` berhasil
- [ ] Sudah di-commit dengan pesan jelas di branch fitur

---

## Fase 0: Persiapan dan Setup

*Milestone 1 dan 2. Referensi: `TECH_STACK.md` bagian 12 dan 13, `DATABASE.md` bagian 10 dan 11.*

- [X] **T0.1** [M] [S] Buat repo Git dan struktur `siat/` (`client/`, `supabase/`, `scripts/`, `docs/`)
  Ref: TECH_STACK 8
  Selesai jika: `.gitignore` mengecualikan `node_modules`, `.env*`, `scripts/.env`, `supabase/.temp`; tujuh dokumen perencanaan (PRD, TECH_STACK, ARCHITECTURE, DATABASE, API, DESIGN, TASKS) ada di `docs/`; `AGENTS.md` ada di root repo; `README.md` berisi cara menjalankan.
- [X] **T0.2** [M] [S] Pasang Node.js LTS, Docker Desktop, Supabase CLI, dan ekstensi VS Code (ESLint, Prettier, Tailwind CSS IntelliSense)
  Selesai jika: `node -v`, `docker ps`, dan `npx supabase --version` berhasil.
- [X] **T0.3** [M] [S] `supabase init` dan `supabase start`, atur `supabase/config.jsonc` (`auth.enable_signup = false`, `auth.email.enabled = true`, `auth.enable_anonymous_sign_ins = false`, `auth.jwt_expiry = 3600`, `auth.site_url` dan `auth.additional_redirect_urls` ke `http://localhost:5173`), buat `client/.env.local`
  Ref: TECH_STACK 12, 13
  Selesai jika: Studio terbuka di `http://127.0.0.1:54323` dan `VITE_SUPABASE_URL` serta `VITE_SUPABASE_ANON_KEY` terisi dari `supabase status`.
- [X] **T0.4** [M] [S] Buat proyek Supabase cloud (satu untuk demo) dan hubungkan dengan `supabase link`; matikan "Allow new users to sign up"
  Ref: ARCH 17
  Selesai jika: `supabase link` berhasil dan pengaturan Auth sesuai.
- [X] **T0.5** [M] [S] Inisialisasi client: `npm create vite@latest client -- --template react`, pasang Tailwind v4 (`@tailwindcss/vite`), alias `@` di `vite.config.js` dan `jsconfig.json`
  Ref: TECH_STACK 13
  Selesai jika: `npm run dev` menampilkan halaman dengan kelas Tailwind berfungsi.
- [X] **T0.6** [M] [S] `npx shadcn@latest init` (JavaScript, `"tsx": false`), tambahkan komponen dasar, dan pasang dependensi pustaka (supabase-js, React Router, TanStack Query, React Hook Form, Zod, lucide-react, date-fns)
  Ref: TECH_STACK 3, 13
  Selesai jika: `Button` dan `Input` shadcn tampil dan `components.json` memuat `"tsx": false`.
- [X] **T0.7** [S] [S] Pertahankan ESLint bawaan Vite dan pasang Prettier (plus `prettier-plugin-tailwindcss`) di client sesuai prinsip Default-First Development (PC-004).
  Ref: AGENTS 4, 5, 11; TECH_STACK 9; DESIGN 10
  Selesai jika: skrip `lint`, `format`, dan `format:check` berjalan; pengurutan class Tailwind CSS v4 berfungsi; production build, UI regression, HMR, dan formatter VS Code lolos; environment files tetap aman.
  Catatan: `eslint-plugin-jsx-a11y` ditunda sampai tersedia versi yang kompatibel dengan ESLint yang masih didukung. Standar aksesibilitas tetap berlaku.
- [X] **T0.8** [M] [M] Buat use case diagram dan alur kerja (untuk laporan kuliah)
  Ref: PRD 11 (tahap Desain), PRD 7
  Selesai jika: diagram use case untuk Admin dan Staf TI dan dua alur utama (peminjaman, kerusakan) tersimpan di `docs/`.
  Catatan: Skipped berdasarkan persetujuan pengguna (PC-005). Pembuatan diagram tidak diperlukan.
- [X] **T0.9** [S] [M] Buat wireframe atau mockup 5 layar kunci (Login, Dashboard, Daftar Aset, Detail Aset, Peminjaman) di Figma
  Ref: DESIGN 7, 13
  Selesai jika: mockup versi mobile dan desktop tersedia (opsional bila tugas tidak meminta).
  Catatan: Skipped berdasarkan persetujuan pengguna (PC-006). Implementasi UI langsung mengacu pada DESIGN.md.

---

## Fase 1: Fondasi Database dan Keamanan

*Milestone 3. Referensi: `DATABASE.md` bagian 7 sampai 11; `ARCHITECTURE.md` bagian 4 dan 7.*

- [ ] **T1.1** [M] [L] Migrasi skema dan baseline security: fungsi `today_wib` dan `set_updated_at`, enum, 12 tabel, indeks, constraint, indeks unik parsial peminjaman aktif, aktivasi RLS, dan pencabutan hak akses klien pada objek SIAT
  Ref: DATABASE 3, 4, 6, 7, 9.1, 9.7.1, 9.7.3, 11
  Selesai jika: `supabase db reset` berhasil dan 12 tabel muncul di Studio dengan constraint sesuai kamus data; trigger `set_updated_at` terpasang; RLS aktif pada seluruh 12 tabel SIAT; `anon` dan `authenticated` tidak memiliki hak akses efektif pada tabel, kolom, identity sequence, dan fungsi SIAT yang telah dibuat, termasuk akses yang diwariskan melalui `PUBLIC` atau role lain; tidak ada kebijakan RLS yang membuka akses klien sebelum T1.5.

  Catatan: PC-001 disetujui pengguna. Foreign key `assets.vendor_id`, `asset_transfers.asset_id`, `asset_transfers.from_location_id`, dan `asset_transfers.to_location_id` menggunakan `ON DELETE RESTRICT` sesuai DATABASE.md v2.1. Implementasi dan verifikasi dilakukan pada T1.1.
  Catatan: PC-002 disetujui pengguna. Kolom `audit_logs.record_id` menggunakan tipe `text` nullable untuk mendukung ID integer dan UUID sesuai DATABASE.md v2.2. Implementasi dan verifikasi skema dilakukan pada T1.1.
  Catatan: PC-007 disetujui pengguna. Baseline security diterapkan dalam migrasi pembuatan objek sesuai DATABASE.md v2.3 bagian 9.7.1. Verifikasi hak akses efektif dilakukan sesuai bagian 9.7.3. Konfigurasi akses final tetap dilakukan pada T1.5.

- [ ] **T1.2** [M] [M] Fungsi pembantu: `is_active_staff`, `is_admin`, `write_audit`, `notify_staff`, dengan pembatasan hak eksekusi sesuai baseline security
  Ref: DATABASE 9, 9.1, 9.7.3 · ARCH 7.2
  Selesai jika: fungsi berjalan sebagai `security definer` dengan `search_path = ''`; `write_audit` dan `notify_staff` tidak bisa dipanggil dari klien; hak eksekusi seluruh fungsi baru dicabut dari `PUBLIC`, `anon`, dan `authenticated` dalam migrasi pembuatannya; verifikasi baseline security sesuai DATABASE 9.7.3 berhasil.
  Catatan: PC-002. Parameter `p_record_id` pada fungsi `write_audit` menggunakan tipe `text` sesuai DATABASE.md v2.2.
  Catatan: PC-007. Hak eksekusi `is_active_staff` dan `is_admin` untuk `authenticated` diberikan pada T1.5. Fungsi internal `write_audit` dan `notify_staff` tetap tidak dapat dipanggil langsung oleh klien.
- [ ] **T1.3** [M] [M] Trigger aset: kode aset otomatis (`asset_counters`) dan `validate_asset`, dengan pembatasan hak eksekusi fungsi trigger sesuai baseline security
  Ref: FR-09 · DATABASE 9, 9.2, 9.7.3, ARCH 9.3
  Selesai jika: insert aset menghasilkan `AST-{tahun}-0001` dan seterusnya; tanggal beli masa depan, kategori nonaktif, dan lokasi nonaktif ditolak dengan kode `PT400` atau `PT409`; hak eksekusi fungsi `assets_before_insert` dan `validate_asset` dicabut dari `PUBLIC`, `anon`, dan `authenticated` dalam migrasi pembuatannya; verifikasi baseline security sesuai DATABASE 9.7.3 berhasil.
- [ ] **T1.4** [M] [M] Trigger audit CRUD (`audit_row_change`) untuk `assets`, `categories`, `locations`, `vendors`, `licenses`, dengan pembatasan hak eksekusi fungsi trigger sesuai baseline security
  Ref: FR-36 · DATABASE 9, 9.2, 9.7.3
  Selesai jika: insert, update, dan delete tercatat di `audit_logs` dengan `user_id` pemanggil; perubahan status atau lokasi aset oleh RPC tidak tercatat ganda; hak eksekusi fungsi `audit_row_change` dicabut dari `PUBLIC`, `anon`, dan `authenticated` dalam migrasi pembuatannya; verifikasi baseline security sesuai DATABASE 9.7.3 berhasil.
  Catatan: PC-002. Trigger `audit_row_change` menggunakan explicit casting `new.id::text` dan `old.id::text` saat memanggil `write_audit`.
- [ ] **T1.5** [M] [L] Migrasi konfigurasi akses final: verifikasi baseline security, `GRANT` tabel dan per kolom, kebijakan RLS, dan hak eksekusi fungsi yang diizinkan
  Ref: FR-02 · DATABASE 9, 9.7.1, 9.7.2, 9.7.3
  Selesai jika: RLS tetap aktif pada seluruh 12 tabel SIAT; `anon` tidak memiliki hak akses efektif pada tabel, kolom, identity sequence, dan fungsi SIAT; `authenticated` hanya memiliki hak akses yang diizinkan sesuai DATABASE 9.7.2, termasuk pemeriksaan akses yang diwariskan melalui `PUBLIC` atau role lain; identity sequence dan fungsi internal tetap tidak dapat diakses langsung oleh klien; tanpa login semua tabel dan RPC SIAT ditolak; update langsung `status`, `kode_aset`, `location_id`, `pj_nama`, `deleted_at` ditolak; Staf TI tidak bisa membaca `audit_logs` dan profil pengguna lain; pengujian perilaku akses yang diizinkan dan ditolak sesuai aturan bisnis serta verifikasi final access configuration sesuai DATABASE 9.7.3 berhasil.
  Catatan: PC-007. T1.5 melanjutkan baseline security yang diterapkan sejak T1.1 dan dipertahankan pada T1.2 sampai T1.4. Hak akses diberikan secara eksplisit sesuai DATABASE.md v2.3 bagian 9.7.2. Pengujian regresi keamanan dengan pgTAP tetap dilakukan pada T1.8.
- [ ] **T1.6** [M] [S] Bucket Storage `asset-photos` (batas 2 MB, jpg dan png) dan kebijakan `storage.objects`
  Ref: FR-10 · DATABASE 9.8
  Selesai jika: pengguna aktif bisa mengunggah dan menghapus, tanpa login tidak bisa menulis, dan foto bisa dibaca lewat URL publik.
- [ ] **T1.7** [M] [M] Seeder: `supabase/seed.sql` (data master, 20 sampai 30 aset bervariasi, lisensi, peminjaman termasuk yang lewat jatuh tempo, pemeliharaan) dan `scripts/seed-users.js` (1 Admin dan 2 Staf TI)
  Ref: DATABASE 10
  Selesai jika: `db reset` lalu `node scripts/seed-users.js` menghasilkan data seperti tabel 10.1 (password `Password123!`); tanggal relatif; aset `DIPINJAM` punya peminjaman aktif; skrip aman dijalankan ulang.
- [ ] **T1.8** [M] [M] Tes pgTAP awal: akses anonim, Staf TI vs Admin, grant kolom aset (skenario 3, 6, 7, 22)
  Ref: API 16
  Selesai jika: `supabase test db` hijau.

---

## Fase 2: Fondasi Frontend

*Milestone 3. Referensi: `DESIGN.md` bagian 2 sampai 7, 11, 13; `ARCHITECTURE.md` bagian 3.*

- [ ] **T2.1** [M] [S] Siapkan `index.html`: `lang="id"`, viewport (`viewport-fit=cover`), `color-scheme`, `theme-color`, skrip anti-kedip tema, font Inter
  Ref: DESIGN 3.8
- [ ] **T2.2** [M] [M] Tulis `index.css`: token terang dan gelap, pemetaan variabel shadcn, `@theme inline`, gaya fokus global; selaraskan komponen shadcn (tinggi kontrol 40 dan 44px sentuh, cincin fokus penuh, font input 16px di mobile)
  Ref: DESIGN 2, 3.8
  Selesai jika: warna komponen shadcn mengikuti token di kedua tema dan tidak ada hex mentah di komponen.
- [ ] **T2.3** [M] [S] Buat `ThemeProvider` (terang, gelap, ikuti sistem, simpan di `localStorage`) dan pengalih tema
  Ref: DESIGN 4.1
  Selesai jika: tema berganti tanpa kedip; `Toaster` Sonner ikut berubah.
- [ ] **T2.4** [M] [M] `lib/supabase.js`, `lib/errors.js` (`AppError`, `toAppError`, pemetaan constraint), `lib/constants.js`, `lib/format.js` (tanggal, Rupiah, `hitungUmur`, `escapeLike`), dan `QueryClientProvider`
  Ref: API 1, 15
  Selesai jika: pesan error constraint dan `PT###` dipetakan sesuai `API.md` 1.4 dan 1.6; tes unit `hitungUmur`, `escapeLike`, dan `toAppError` lulus.
- [ ] **T2.5** [M] [L] `AuthContext` (sesi, profil, pemeriksaan `is_active`, logout otomatis 30 menit tidak aktif), `ProtectedRoute` dengan daftar peran, konfigurasi rute lengkap, halaman `/403`, `/404`, `/500`
  Ref: FR-01, FR-02 · ARCH 3.3, 3.4 · API 2.3, 2.6
  Selesai jika: akun nonaktif langsung di-logout; Staf TI membuka `/users` diarahkan ke `/403`.
- [ ] **T2.6** [M] [L] Bangun **app shell**: sidebar desktop (dikelompokkan), header (pencarian, pengalih tema, ikon notifikasi, profil), bottom nav mobile, rail ikon tablet, menu per peran, hook `useBreakpoint`, skip link
  Ref: DESIGN 7.1 sampai 7.3
  Selesai jika: menu hanya yang diizinkan per peran; tidak ada scroll horizontal di 320px.
- [ ] **T2.7** [M] [M] Komponen bersama: `StatusBadge`, `LifeBadge`, `PageHeader`, `EmptyState`, `ErrorState`, skeleton, `ResponsivePanel`, dialog konfirmasi hapus, `CurrencyInput`, `DatePicker`, `Combobox`
  Ref: DESIGN 7.7, 7.8, 7.11, 9, 14
- [ ] **T2.8** [M] [M] Halaman **Login** dengan state gagal, terlalu sering (429), akun nonaktif, dan teks "Lupa password? Hubungi Admin"
  Ref: FR-01 · DESIGN 9, 11.3
- [ ] **T2.9** [M] [M] Halaman **Profil**: ubah nama, ganti password (verifikasi password lama), pilihan tema, keluar
  Ref: FR-04 · API 2.4, 2.5 · DESIGN 4.1, 13

---

## Fase 3: Pengguna dan Data Master

*Milestone 3. Referensi: `API.md` bagian 3 dan 4.*

**Backend**

- [ ] **T3.1** [M] [L] Edge Function `admin-users`: `create`, `update` (nonaktifkan dengan ban, tidak boleh ubah diri sendiri), `reset_password` (password sementara hanya sekali), verifikasi pemanggil Admin aktif, CORS, dan audit `CREATE_USER`, `UPDATE_USER`, `RESET_PASSWORD`
  Ref: FR-02, FR-03 · API 3
  Selesai jika: Staf TI mendapat 403; profil yang gagal ditulis membatalkan akun Auth yang baru dibuat; email dan peran tersinkron.

**Frontend**

- [ ] **T3.2** [M] [L] Halaman **Pengguna**: daftar dengan filter, tambah, ubah, aktif atau nonaktif, dialog reset password (password sementara tampil sekali dengan tombol Salin)
  Ref: FR-03 · DESIGN 11.3, 13
- [ ] **T3.3** [M] [S] `api/master.js` dan hook `useMasterOptions(jenis)` untuk dropdown (`is_active = true`, `limit=100`, `staleTime` 5 menit)
  Ref: API 4
- [ ] **T3.4** [M] [M] Halaman **Data Master** (tab Kategori, Lokasi, Vendor) dengan CRUD dan penanganan `23503` (hitung pemakaian lalu tawarkan nonaktifkan)
  Ref: FR-05 sampai FR-07 · API 4.2 · DESIGN 13

**Pengujian**

- [ ] **T3.5** [M] [S] Tes: skenario 4 (Staf TI ditolak di `admin-users`), 16 (hapus kategori terpakai), dan 21 (pengguna nonaktif)

---

## Fase 4: Manajemen Aset

*Milestone 3. Referensi: `API.md` bagian 5; `DESIGN.md` bagian 7.4, 7.5, 7.7, 7.13, 8.1.*

**Database dan akses data**

- [ ] **T4.1** [M] [L] `api/assets.js` daftar dan detail: pencarian (`kode_aset`, `nama`, `merek`, `model`, `serial_number`) dengan `escapeLike`, filter, sorting daftar putih, paginasi, filter `deleted_at is null`, relasi, `loan_aktif`, dan `hitungUmur`
  Ref: FR-11, FR-13, FR-29 · API 5.1, 5.3
- [ ] **T4.2** [M] [M] Tambah dan ubah aset (insert dan update dengan kolom yang di-grant), dan migrasi RPC `delete_asset` (Admin, hanya `TERSEDIA` atau `RUSAK`)
  Ref: FR-08, FR-10 · API 5.2, 5.4, 5.5
  Selesai jika: audit `CREATE_ASSET`, `UPDATE_ASSET`, `DELETE_ASSET` tercatat; Staf TI mendapat 403 pada `delete_asset`.
- [ ] **T4.3** [M] [M] Migrasi RPC `transfer_asset` (tulis `asset_transfers` dan perbarui lokasi atau penanggung jawab; tolak `DIPINJAM` dan `DIHAPUS`)
  Ref: FR-20 · API 5.8
- [ ] **T4.4** [M] [M] Unggah foto: kompres di klien, upload ke Storage, update `foto`, hapus foto lama, opsi coba ulang
  Ref: FR-10 · API 5.6
- [ ] **T4.5** [M] [M] `getAssetHistory` (peminjaman, pemeliharaan, perpindahan) dengan tiga query paralel
  Ref: FR-13 · API 5.7

**Frontend**

- [ ] **T4.6** [M] [L] Halaman **Data Aset**: tabel desktop dan kartu mobile, filter (drawer di mobile), chip filter aktif, pencarian dengan debounce, paginasi, filter tersimpan di URL, `LifeBadge`
  Ref: FR-11 · DESIGN 7.4, 7.5
- [ ] **T4.7** [M] [L] Form **Tambah dan Ubah Aset** bertahap (Identitas, Pembelian dan Garansi, Lokasi dan Penanggung Jawab, Foto) dengan React Hook Form dan Zod; pesan database ke form; unggah foto setelah simpan
  Ref: FR-08 sampai FR-10 · DESIGN 7.7
- [ ] **T4.8** [M] [L] Halaman **Detail Aset**: tab Informasi, Riwayat (timeline), QR; tombol Ubah, Pindahkan, Pinjam, Catat Kerusakan, Hapus (Admin) sesuai peran dan status (nonaktif dengan alasan)
  Ref: FR-13 · DESIGN 7.14, 8.1
- [ ] **T4.9** [S] [M] Komponen **label QR** (`qrcode.react`, isi `{origin}/assets/{id}`, kode aset di bawah QR, pilihan ukuran label, pratinjau, cetak selalu tema terang)
  Ref: FR-12 · DESIGN 7.13
- [ ] **T4.10** [M] [M] Drawer **Pindahkan Aset** dan dialog **Hapus Aset**
  Ref: FR-20, FR-08 · DESIGN 8.4, 8.5

**Pengujian**

- [ ] **T4.11** [M] [M] Tes skenario 5, 6, 7, 15 (kode aset, update langsung kolom terlarang, insert dengan `status`, `delete_asset` oleh Staf TI dan pada aset dipinjam)

---

## Fase 5: Peminjaman

*Milestone 4. Referensi: `API.md` bagian 6; `DESIGN.md` bagian 8.2.*

**Database**

- [ ] **T5.1** [M] [L] Migrasi RPC `create_loan`: kunci baris aset, aset harus `TERSEDIA`, tanggal valid, loan `BERJALAN`, aset `DIPINJAM`, `pj_nama` peminjam, audit `CREATE_LOAN`
  Ref: FR-15, FR-17, FR-18 · API 6.2 · DATABASE 9.3
  Selesai jika: dua pemanggilan bersamaan untuk aset yang sama, hanya satu yang berhasil.
- [ ] **T5.2** [M] [L] Migrasi RPC `return_loan`: hanya `BERJALAN` atau `TERLAMBAT`, `p_kondisi_kembali` wajib, `pj_nama` dikosongkan; kondisi rusak membuat aset `DALAM_PERBAIKAN` dan **tiket `KOREKTIF` otomatis**; hasil memuat `loan`, `asset`, `maintenance`
  Ref: FR-16 sampai FR-18 · API 6.3 · DATABASE 9.4
  Selesai jika: `BAIK` atau `CUKUP` membuat aset `TERSEDIA`; audit `RETURN_LOAN` tercatat.

**Frontend**

- [ ] **T5.3** [M] [M] `api/loans.js` dan hook: daftar dengan filter (`status`, `asset_id`, `overdue`, `search`), paginasi, relasi aset dan pencatat; `createLoan` dan `returnLoan`
  Ref: API 6.1
- [ ] **T5.4** [M] [L] Halaman **Peminjaman**: tab (Semua, Berjalan, Terlambat, Dikembalikan), tabel atau kartu, badge status, badge Terlambat juga untuk `BERJALAN` yang lewat jatuh tempo
  Ref: FR-19 · DESIGN 8.2, 3.5
- [ ] **T5.5** [M] [M] Drawer **Catat Peminjaman** (pilih aset `TERSEDIA` dengan pencarian server, data peminjam, tanggal, keperluan) dan deep link `/loans?pinjam=1&asset_id=`; tangani 409
  Ref: FR-15 · DESIGN 8.2, 13
- [ ] **T5.6** [M] [M] Drawer **Kembalikan Aset** (kondisi, tanggal, catatan, info tiket otomatis bila rusak, tautan ke tiket)
  Ref: FR-16, FR-17 · DESIGN 8.2

**Pengujian**

- [ ] **T5.7** [M] [M] Tes skenario 8 sampai 12 (aset dipinjam, aset tersedia, pencatatan bersamaan, kembali rusak, kembali baik)

---

## Fase 6: Pemeliharaan

*Milestone 4. Referensi: `API.md` bagian 7; `DESIGN.md` bagian 8.3.*

**Database**

- [ ] **T6.1** [M] [M] Migrasi RPC `create_maintenance`: `KOREKTIF` mulai `DILAPORKAN`, `PREVENTIF` mulai `DIJADWALKAN` dengan `p_jadwal_berikutnya` wajib; aset `DIHAPUS` ditolak; `pelapor_nama`; audit
  Ref: FR-21, FR-23 · API 7.2
- [ ] **T6.2** [M] [M] Migrasi RPC `start_maintenance` (dari `DILAPORKAN` atau `DIJADWALKAN`, pemeliharaan `PROSES`, aset `DALAM_PERBAIKAN`, tolak jika aset `DIPINJAM`) dan `cancel_maintenance` (hanya `DILAPORKAN` atau `DIJADWALKAN`, aset kembali `TERSEDIA` bila tidak ada tiket terbuka lain)
  Ref: FR-22, FR-24 · API 7.3, 7.5
- [ ] **T6.3** [M] [L] Migrasi RPC `complete_maintenance`: `p_hasil` `BERHASIL` atau `GAGAL`, `p_tindakan` wajib, biaya, `p_kondisi_aset`; aset `TERSEDIA` atau `RUSAK`; buat jadwal berkala baru bila `p_jadwal_berikutnya` diisi (preventif)
  Ref: FR-22, FR-23 · API 7.4

**Frontend**

- [ ] **T6.4** [M] [M] `api/maintenances.js` dan hook: daftar dengan filter dan paginasi, serta pemanggil RPC
  Ref: API 7.1
- [ ] **T6.5** [M] [L] Halaman **Pemeliharaan**: tab Tiket (KOREKTIF) dan Jadwal (PREVENTIF), filter status, badge
  Ref: DESIGN 8.3
- [ ] **T6.6** [M] [M] Form **Catat Kerusakan** (dipakai juga dari detail aset) dan **Jadwalkan Servis**
  Ref: FR-21, FR-23
- [ ] **T6.7** [M] [L] Drawer **Mulai Perbaikan**, **Selesaikan** (hasil, tindakan, biaya, kondisi aset, jadwal berikutnya), dan **Batalkan**
  Ref: FR-22, FR-24 · DESIGN 8.3

**Pengujian**

- [ ] **T6.8** [M] [M] Tes skenario 13 dan 14 (mulai pada aset dipinjam, selesai gagal membuat aset `RUSAK`) dan pembatalan tiket terakhir mengembalikan aset `TERSEDIA`

---

## Fase 7: Pemantauan, Dashboard, dan Lisensi

*Milestone 5. Referensi: `API.md` bagian 8 dan 9; `DESIGN.md` bagian 7.9, 7.10, 8.6, 8.9, 11.2.*

**Database**

- [ ] **T7.1** [M] [L] Migrasi RPC `monitoring_summary`
  Ref: FR-25 · API 9.1
- [ ] **T7.2** [S] [L] Migrasi RPC `monitoring_warranty_expiring`, `monitoring_license_expiring`, `monitoring_maintenance_overdue`, `monitoring_end_of_life` (parameter hari, limit, offset, `p_threshold` default 0,9)
  Ref: FR-26 sampai FR-29 · API 9.2 sampai 9.5 · DATABASE 9.6
- [ ] **T7.3** [M] [L] Migrasi RPC `monitoring_trends` (pengadaan dan biaya pemeliharaan per bulan, bulan kosong diisi 0)
  Ref: FR-30 · API 9.6
- [ ] **T7.4** [S] [M] `api/licenses.js` dan hook: CRUD, `seat_tersisa`, filter `expiring_in_days`, validasi seat lewat constraint
  Ref: FR-27 · API 8

**Frontend**

- [ ] **T7.5** [M] [L] **Dashboard** per peran: kartu metrik yang bisa diketuk ke daftar terfilter, banner (terlambat, garansi, lisensi), chart status dan kategori dan kondisi
  Ref: FR-25 · DESIGN 7.10, 11.2
- [ ] **T7.6** [S] [L] **Chart tren** pengadaan dan biaya pemeliharaan dengan `chart` shadcn: warna dari `--chart-n`, legenda, ringkasan teks, tombol "Lihat sebagai tabel", tinggi tetap
  Ref: FR-30 · DESIGN 7.9
- [ ] **T7.7** [S] [M] Daftar **garansi**, **lisensi**, **servis terlewat**, dan **akhir masa pakai** di dashboard (dengan sisa hari dan `LifeBadge`)
  Ref: FR-26 sampai FR-29 · DESIGN 8.9
- [ ] **T7.8** [S] [L] Halaman **Lisensi**: daftar dengan indikator seat dan sisa hari, form tambah dan ubah, filter "Kedaluwarsa dalam 30 hari"
  Ref: FR-27 · DESIGN 8.6

**Pengujian**

- [ ] **T7.9** [M] [M] Tes skenario 17 (seat melebihi), 18 (garansi 10 hari muncul), dan akurasi angka dashboard terhadap data seed

---

## Fase 8: Laporan

*Milestone 5. Referensi: `API.md` bagian 11; `DESIGN.md` bagian 8.8.*

- [ ] **T8.1** [M] [L] Migrasi RPC `report_assets`, `report_loans`, `report_maintenances`, `report_licenses` dengan filter periode, kategori, lokasi, status; validasi rentang tanggal (400)
  Ref: FR-33, FR-35 · API 11
  Selesai jika: satu sumber data dipakai oleh pratinjau, Excel, dan PDF.
- [ ] **T8.2** [M] [M] Ekspor **Excel** (`exceljs`, impor dinamis) dari hasil RPC
  Ref: FR-34 · API 11.2, 15.4
- [ ] **T8.3** [M] [L] Ekspor **PDF** (`jspdf` + `jspdf-autotable`): judul, periode, ringkasan, tabel, tanggal cetak
  Ref: FR-34 · API 11.2
- [ ] **T8.4** [M] [L] Halaman **Laporan**: pilih jenis, periode, kategori, lokasi, status; **Pratinjau**; tombol **Unduh PDF** dan **Unduh Excel**
  Ref: FR-33 sampai FR-35 · DESIGN 8.8
- [ ] **T8.5** [M] [S] Tes skenario 20 (jumlah baris Excel sama dengan tabel pratinjau pada filter yang sama)

---

## Fase 9: Notifikasi, Scheduler, dan Audit Log

*Milestone 4 dan 5. Referensi: `API.md` bagian 10, 12, 13; `ARCHITECTURE.md` bagian 10; `DESIGN.md` bagian 12.4.*

**Database**

- [ ] **T9.1** [S] [M] `api/notifications.js` dan hook: daftar milik sendiri, filter `dibaca`, hitung belum dibaca, tandai dibaca
  Ref: FR-31 · API 10
- [ ] **T9.2** [S] [L] Migrasi fungsi job: `job_mark_overdue_loans`, `job_check_warranty_expiry`, `job_check_license_expiry`, `job_check_maintenance_schedule`, `job_check_end_of_life`, semua **idempotent** lewat `dedup_key` dan tidak di-grant ke klien
  Ref: FR-19, FR-26 sampai FR-29, FR-31 · ARCH 10.1, DATABASE 8, 9.8
- [ ] **T9.3** [S] [M] Migrasi RPC `run_jobs` (Admin, nama job atau `all`, hasil per job, audit `RUN_JOB`) dan jadwal `pg_cron` (jam WIB dikonversi ke UTC)
  Ref: API 13 · DATABASE 9.8
  Selesai jika: `select * from cron.job` menampilkan 5 jadwal; Staf TI mendapat 403 pada `run_jobs`.

**Frontend**

- [ ] **T9.4** [S] [L] **Pusat notifikasi**: popover desktop, halaman `/notifications` di mobile, badge dari hitung belum dibaca, polling 30 detik (berhenti saat tab tidak aktif), tautan lewat `ref_type` dan `ref_id`, `aria-live`
  Ref: FR-31 · DESIGN 12.4
- [ ] **T9.5** [S] [M] Halaman **Audit Log** (Admin): filter, tabel, detail JSON dapat dibuka
  Ref: FR-36, FR-37 · API 12 · DESIGN 13
- [ ] **T9.6** [S] [S] **Tinjau cakupan audit**: pastikan semua aksi pada `API.md` bagian 12.2 tercatat (periksa satu per satu)
- [ ] **T9.7** [S] [S] Kartu **Jalankan Pengecekan Otomatis** di dashboard Admin (untuk demo)
  Ref: DESIGN 11.2

**Pengujian**

- [ ] **T9.8** [S] [M] Tes skenario 19 (job dijalankan dua kali, notifikasi baru kedua = 0) dan 22 (Staf TI ditolak di audit log dan notifikasi pengguna lain)

---

## Fase 10: Fitur Opsional

*Prioritas Could. Kerjakan hanya jika fase 1 sampai 9 sudah stabil.*

- [ ] **T10.1** [C] [L] Migrasi RPC `import_assets`: validasi per baris, simpan baris valid dalam satu transaksi, laporan baris gagal; jika semua gagal tidak ada yang tersimpan
  Ref: FR-14 · API 5.9
- [ ] **T10.2** [C] [M] Drawer **Import Aset**: unggah CSV, parse dengan papaparse, daftar kolom, hasil ringkasan, tabel baris gagal
  Ref: DESIGN 8.7
- [ ] **T10.3** [C] [M] Notifikasi **email**: Edge Function pengirim email (kunci layanan di `supabase secrets`) dipicu setelah job harian untuk peminjaman terlambat dan garansi segera habis, dengan sakelar konfigurasi
  Ref: FR-32 · ARCH 10.3
- [ ] **T10.4** [C] [L] Halaman **Pindai QR** (`html5-qrcode`, input manual, hasil membuka detail aset, state izin kamera) dan **mode Stock Opname** (hasil disimpan di perangkat)
  Ref: FR-38 · DESIGN 7.13
- [ ] **T10.5** [C] [M] Ganti polling notifikasi dengan **Supabase Realtime** (langganan perubahan `notifications` milik sendiri), polling tetap sebagai cadangan
  Ref: ARCH 10.3, 20

---

## Fase 11: Pengujian dan Perbaikan

*Milestone 6. Referensi: `API.md` bagian 16, `DESIGN.md` bagian 17, `PRD.md` bagian 14.*

- [ ] **T11.1** [M] [M] Jalankan seluruh **22 skenario** pada `API.md` bagian 16 dan catat hasilnya (lulus atau gagal)
- [ ] **T11.2** [M] [M] Buat **tabel uji black box** dari kriteria penerimaan PRD (Must have berjalan, hak akses per peran, status otomatis, dashboard sesuai database, laporan akurat) dengan kolom skenario, langkah, hasil diharapkan, hasil aktual, status
  Selesai jika: tabel siap dilampirkan ke laporan kuliah.
- [ ] **T11.3** [M] [M] Uji manual **per peran** (Admin dan Staf TI): menu yang tampil, halaman yang bisa dibuka langsung lewat URL, data yang terlihat
  Ref: DESIGN 11.1
- [ ] **T11.4** [M] [M] Uji **responsif** di 320, 360, 390, 768, 1024, 1440px: tanpa scroll horizontal, target sentuh 44px
  Ref: DESIGN 17
- [ ] **T11.5** [M] [M] Uji **tema terang dan gelap**: kontras, fokus, pesan error, badge, chart
  Ref: DESIGN 4.2, 17
- [ ] **T11.6** [S] [M] Uji **aksesibilitas**: navigasi keyboard penuh, skip link, `aria-label` tombol ikon, axe, satu alur dengan pembaca layar
  Ref: DESIGN 10
- [ ] **T11.7** [S] [S] Ukur **Lighthouse** mobile (target Performance 85 ke atas, Accessibility 95 ke atas) dan waktu muat halaman utama di bawah 3 detik
  Ref: PRD 8, DESIGN 15
- [ ] **T11.8** [M] [M] **Tinjau keamanan** sesuai `ARCHITECTURE.md` bagian 13: RLS aktif di semua tabel, tidak ada grant ke `anon`, semua fungsi `security definer` memakai `search_path = ''` dan memeriksa peran, tidak ada `service_role` di `client/`, bucket Storage benar, `.env` tidak di Git, sign-up dimatikan
- [ ] **T11.9** [M] [L] **Penyangga perbaikan bug** dari hasil T11.1 sampai T11.8

---

## Fase 12: Deploy, Dokumentasi, dan Demo

*Milestone 7. Referensi: `ARCHITECTURE.md` bagian 17, `TECH_STACK.md` bagian 11.*

- [ ] **T12.1** [M] [M] Siapkan proyek Supabase production: `supabase db push`, aktifkan `pg_cron`, periksa pengaturan Auth (sign-up mati, Site URL, Redirect URLs, JWT 3600 detik)
- [ ] **T12.2** [M] [M] Deploy Edge Function (`supabase functions deploy admin-users`), buat akun Admin pertama dan data demo (ganti password bawaan)
  Ref: ARCH 17
- [ ] **T12.3** [M] [M] Deploy frontend (Vercel atau Netlify) dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` production, dan aturan rewrite agar rute SPA (`/assets/12`) tidak 404 saat di-refresh
- [ ] **T12.4** [M] [S] **Smoke test** di production: login, satu alur peminjaman dan pengembalian, satu ekspor, satu `run_jobs`
- [ ] **T12.5** [M] [S] Backup: `supabase db dump` sebelum demo dan catat cara memulihkan
  Ref: PRD 8, DATABASE 12
- [ ] **T12.6** [M] [M] Tulis **manual pengguna** singkat per peran (dengan tangkapan layar)
- [ ] **T12.7** [M] [L] Susun **laporan** (latar belakang, PRD, desain, implementasi, pengujian, kesimpulan) dan **slide presentasi**
- [ ] **T12.8** [M] [S] Siapkan **skrip demo**: urutan alur (login Admin, tambah aset, Staf TI mencatat peminjaman, pengembalian rusak, perbaikan, dashboard, laporan), akun per peran, tombol job manual
  Ref: TECH_STACK 11 (proyek gratis bisa dijeda, pulihkan dulu sebelum demo)
- [ ] **T12.9** [S] [S] Sinkronkan dokumen akhir: tandai fitur yang tidak jadi dikerjakan, perbarui versi dokumen (termasuk `AGENTS.md`), rapikan `README.md`

---

## 17. Ketertelusuran Kebutuhan (FR ke Tugas)

| FR | Tugas | FR | Tugas |
|---|---|---|---|
| FR-01 | T2.5, T2.8 | FR-20 | T4.3, T4.10 |
| FR-02 | T1.5, T2.5, T3.1 | FR-21 | T6.1, T6.6 |
| FR-03 | T3.1, T3.2 | FR-22 | T6.2, T6.3, T6.7 |
| FR-04 | T2.9 | FR-23 | T6.1, T6.3, T6.6 |
| FR-05 sampai FR-07 | T3.3, T3.4 | FR-24 | T6.2, T6.7 |
| FR-08 | T4.2, T4.7, T4.10 | FR-25 | T7.1, T7.5 |
| FR-09 | T1.3 | FR-26 | T7.2, T7.7 |
| FR-10 | T4.2, T4.4, T4.7 | FR-27 | T7.2, T7.4, T7.8 |
| FR-11 | T4.1, T4.6 | FR-28 | T7.2, T7.7 |
| FR-12 | T4.9 | FR-29 | T4.1, T7.2, T7.7 |
| FR-13 | T4.1, T4.5, T4.8 | FR-30 | T7.3, T7.6 |
| FR-14 | T10.1, T10.2 | FR-31 | T9.1, T9.2, T9.4 |
| FR-15 | T5.1, T5.5 | FR-32 | T10.3 |
| FR-16 | T5.2, T5.6 | FR-33 | T8.1, T8.4 |
| FR-17 | T5.1, T5.2, T5.6 | FR-34 | T8.2, T8.3, T8.4 |
| FR-18 | T5.1, T5.2 | FR-35 | T8.1, T8.4 |
| FR-19 | T5.4, T9.2 | FR-36 | T1.2, T1.4, T9.5, T9.6 |
| FR-37 | T9.5 | FR-38 | T10.4 |

---

## 18. Jika Waktu Mepet

Urutan pemangkasan dari yang paling aman dipangkas (sesuai MoSCoW di `PRD.md` bagian 12):

1. **Pertama dipangkas:** Fase 10 seluruhnya (import, email, stock opname, realtime). Tidak memengaruhi kriteria penerimaan.
2. **Kedua:** pemindai QR (T10.4) dan pratinjau cetak label (T4.9). Cukup tampilkan QR di detail aset.
3. **Ketiga:** chart tren (T7.6) dan daftar indikator tambahan (T7.2 bagian servis terlewat dan akhir masa pakai, T7.7). Pertahankan kartu metrik dan chart status.
4. **Keempat:** halaman Audit Log (T9.5). Tetap pertahankan trigger dan fungsi audit di database (sudah ada dari T1.4 dan fungsi RPC) agar FR-36 terpenuhi.
5. **Kelima:** email dan jadwal `pg_cron`. Pertahankan notifikasi dalam aplikasi dan tombol `run_jobs` agar bisa didemokan.

**Jangan dipangkas** (kriteria penerimaan Must have): login dan peran (termasuk RLS), CRUD aset, master data, peminjaman dan pengembalian dengan status otomatis, pemeliharaan, dashboard, dan laporan yang bisa diekspor.

**Penyederhanaan tampilan bila perlu:** pakai tabel biasa di mobile dengan scroll di dalam kontainernya (lewati kartu), dan lewati mode gelap (`ThemeProvider` tetap bisa dibuat belakangan karena token sudah terpisah). Jangan melewati pengujian RLS.

---

## 19. Alur Git dan Konvensi Kerja

| Hal | Aturan |
|---|---|
| Branch | `main` stabil, satu branch per fitur: `feature/assets`, `feature/loans`, dst |
| Commit | Singkat dan jelas, mengikuti pola `jenis: ringkasan`, contoh `feat: tambah rpc create_loan`, `fix: tolak aset dipinjam saat dipindahkan` |
| Merge | Setelah tugas memenuhi Definition of Done (bagian 3) |
| Migrasi | Satu perubahan skema, satu berkas migrasi bernama jelas; jangan edit migrasi yang sudah dipakai |
| Rahasia | Jangan commit `.env*` atau `service_role`; sediakan `.env.example` |
| Perubahan kontrak | Ubah `API.md` lebih dulu, baru kode. Ubah skema di `DATABASE.md` lebih dulu, baru migrasi |
| Dokumen | Tiap perubahan yang memengaruhi dokumen lain disinkronkan di commit yang sama |
| Tes | Jalankan `supabase test db` dan `npm run lint` sebelum merge |

---

## 20. Pelacak Progres

Perbarui tabel ini setiap selesai satu fase.

| Fase | Jumlah tugas | Selesai | Status | Catatan |
|---|---:|---:|---|---|
| 0. Persiapan dan setup | 9 | 9 | Selesai | T0.1–T0.7 selesai; T0.8 skipped (PC-005); T0.9 skipped (PC-006) |
| 1. Fondasi database dan keamanan | 8 | 0 | Belum mulai | |
| 2. Fondasi frontend | 9 | 0 | Belum mulai | |
| 3. Pengguna dan data master | 5 | 0 | Belum mulai | |
| 4. Manajemen aset | 11 | 0 | Belum mulai | |
| 5. Peminjaman | 7 | 0 | Belum mulai | |
| 6. Pemeliharaan | 8 | 0 | Belum mulai | |
| 7. Pemantauan, dashboard, lisensi | 9 | 0 | Belum mulai | |
| 8. Laporan | 5 | 0 | Belum mulai | |
| 9. Notifikasi, scheduler, audit log | 8 | 0 | Belum mulai | |
| 10. Fitur opsional | 5 | 0 | Belum mulai | |
| 11. Pengujian dan perbaikan | 9 | 0 | Belum mulai | |
| 12. Deploy, dokumentasi, demo | 9 | 0 | Belum mulai | |
| **Total** | **102** | **9** | |7 Selesai, 2 Skipped |
