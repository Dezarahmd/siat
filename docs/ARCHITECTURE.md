# ARCHITECTURE: SIAT (Sistem Informasi Aset TI)

Dokumen ini menjelaskan arsitektur teknis SIAT berdasarkan `PRD.md` dan `TECH_STACK.md` (React + Supabase + Tailwind/shadcn, JavaScript).

Versi 3.0 | Status: Draft

> **Dokumen terkait:** `PRD.md` (kebutuhan), `TECH_STACK.md` (teknologi dan setup), `DATABASE.md` (kamus data, RLS, fungsi SQL, seeder), `API.md` (kontrak query, RPC, dan Edge Function), `DESIGN.md` (desain antarmuka, token, komponen, dan alur layar). Rancangan tabel lengkap ada di `DATABASE.md` dan menjadi **acuan utama** untuk struktur data. Kontrak operasi data ada di `API.md` dan menjadi **acuan utama** untuk pemanggilan dari frontend.

## 1. Ringkasan Arsitektur

SIAT dibangun sebagai **SPA (Single Page Application) + Backend-as-a-Service**:

- **Client:** React (Vite) berjalan di browser dan berbicara langsung ke Supabase lewat `supabase-js`.
- **Backend:** Supabase menyediakan PostgreSQL, Auth, Storage, dan API otomatis (PostgREST). Tidak ada server aplikasi sendiri.
- **Logika bisnis:** ditulis di database sebagai **fungsi SQL (RPC)**, trigger, constraint, dan **Row Level Security (RLS)**.
- **Fungsi server khusus:** satu Edge Function (`admin-users`) untuk operasi akun yang butuh `service_role`.
- **Jadwal:** `pg_cron` menjalankan job harian dan mingguan di dalam database.

**Prinsip utama:**

- **Sederhana:** satu repo, satu proyek Supabase, satu database.
- **Aturan di database:** hak akses dan aturan status aset tidak bergantung pada frontend, karena frontend langsung berada di tangan pengguna.
- **Aman secara bawaan:** semua tabel RLS aktif, hak `anon` dicabut, `GRANT` per kolom, tidak ada `service_role` di browser.
- **Transaksional:** perubahan multi-tabel selalu lewat satu fungsi RPC (satu panggilan = satu transaksi).
- **Modular:** kode frontend dikelompokkan per fitur (assets, loans, maintenances, dst), migrasi SQL per topik.
- **Teraudit:** aksi penting tercatat otomatis oleh trigger atau fungsi.

## 2. Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
    subgraph Client["Client (Browser)"]
        SPA["React SPA: Router, Context, TanStack Query, Tailwind + shadcn/ui"]
        SB["supabase-js"]
    end

    subgraph Supabase["Supabase"]
        AUTH["Auth (JWT)"]
        REST["PostgREST (query tabel dan RPC)"]
        STO["Storage (asset-photos)"]
        EF["Edge Function admin-users"]
        subgraph PG["PostgreSQL"]
            RLS["RLS dan GRANT per kolom"]
            FN["Fungsi RPC dan trigger"]
            TBL[("Tabel")]
            CRON["pg_cron: job_*"]
        end
    end

    SMTP["Layanan email (opsional)"]

    SPA --> SB
    SB -->|"signIn, signOut"| AUTH
    SB -->|"from() dan rpc()"| REST
    SB -->|"upload foto"| STO
    SB -->|"invoke (Admin)"| EF
    REST --> RLS --> FN --> TBL
    CRON --> FN
    EF --> AUTH
    EF --> TBL
    EF -.-> SMTP
```

## 3. Arsitektur Frontend

### 3.1 Lapisan Frontend

| Lapisan | Tanggung jawab | Teknologi |
|---|---|---|
| Routing | Pemetaan URL ke halaman, proteksi per peran | React Router, `ProtectedRoute` |
| Halaman (features) | Tampilan per fitur (aset, peminjaman, dst) | React + shadcn/ui + Tailwind |
| Komponen bersama | Layout, badge status, panel responsif, state kosong dan error | shadcn/ui, komponen sendiri |
| Data layer | Memanggil Supabase, cache, loading dan error | `api/*.js` + TanStack Query |
| State auth | Menyimpan sesi, profil, dan peran | React Context |
| Utilitas | Format tanggal dan Rupiah, konstanta status dan peran, normalisasi error | date-fns, `lib/` |

### 3.2 Alur Data di Frontend

```mermaid
flowchart LR
    PAGE["Halaman / Komponen"] --> HOOK["Custom hook (useAssets, useCreateLoan, ...)"]
    HOOK --> TQ["TanStack Query (cache)"]
    TQ --> API["api/*.js"]
    API --> SBC["supabase-js"]
    SBC -->|"HTTPS + JWT"| SUPA["Supabase"]
```

Aturan sederhana:

- Halaman tidak memanggil `supabase` langsung, tetapi lewat custom hook.
- Fungsi pemanggil dikumpulkan di folder `api/`. Fungsi ini memeriksa `error` dari Supabase dan melempar `AppError` yang seragam (`API.md` 15.2).
- Setelah aksi tulis (tambah, ubah, hapus, RPC), cache query terkait di-invalidate agar daftar ter-refresh otomatis.

### 3.3 Peta Halaman

Semua halaman kecuali `/login` hanya untuk pengguna yang sudah masuk (Admin dan Staf TI).

| Rute | Halaman | Peran |
|---|---|---|
| `/login` | Login | Publik |
| `/` | Dashboard pemantauan (isi sedikit berbeda untuk Admin dan Staf TI) | Admin, Staf TI |
| `/assets` | Daftar aset (filter, cari, sort) | Admin, Staf TI |
| `/assets/new`, `/assets/:id/edit` | Form aset | Admin, Staf TI |
| `/assets/:id` | Detail aset, riwayat, QR | Admin, Staf TI |
| `/scan` | Pindai QR untuk mencari aset dan stock opname (FR-38) | Admin, Staf TI |
| `/loans` | Daftar peminjaman, catat peminjaman dan pengembalian | Admin, Staf TI |
| `/maintenances` | Tiket kerusakan, perbaikan, dan jadwal servis | Admin, Staf TI |
| `/licenses` | Lisensi software | Admin, Staf TI |
| `/master/categories`, `/master/locations`, `/master/vendors` | Data master | Admin, Staf TI |
| `/reports` | Laporan dan ekspor | Admin, Staf TI |
| `/notifications` | Notifikasi | Admin, Staf TI |
| `/users` | Kelola pengguna | Admin |
| `/audit-logs` | Log aktivitas | Admin |
| `/profile` | Profil dan ganti password | Admin, Staf TI |

Detail tampilan, komponen, navigasi per peran, dan alur tiap halaman ada di `DESIGN.md`. Tindakan seperti Catat Peminjaman, Kembalikan Aset, Catat Kerusakan, Pindahkan Aset, dan Import Aset berupa panel (modal atau drawer) di dalam halaman terkait, bukan rute tersendiri.

### 3.4 Autentikasi di Frontend

1. Saat aplikasi dibuka, `AuthContext` memanggil `supabase.auth.getSession()` dan berlangganan `onAuthStateChange`.
2. Jika ada sesi, profil sendiri dibaca dari `profiles` (peran dan `is_active`). Jika profil tidak ada atau nonaktif, sesi dihentikan (`signOut`) dan pengguna diarahkan ke `/login` dengan pesan.
3. `ProtectedRoute` mengecek login dan peran sebelum merender halaman.
4. Respons 401 pada query (sesi habis) memicu logout dan redirect. 403 menampilkan pesan "tidak punya akses".
5. Pengguna yang tidak aktif selama 30 menit di-logout otomatis. Saat tab aktif kembali, `is_active` diperiksa ulang.

## 4. Arsitektur Backend (di Database)

### 4.1 Lapisan Backend

| Lapisan | Tanggung jawab |
|---|---|
| Auth | Menyimpan akun dan password (hash), menerbitkan JWT, rate limit login |
| RLS dan `GRANT` | Membatasi tabel, baris, dan kolom yang boleh dibaca atau ditulis tiap peran |
| Constraint dan trigger | Aturan data yang selalu berlaku: kode aset otomatis, validasi aset, seat lisensi, satu peminjaman aktif per aset, audit CRUD |
| Fungsi RPC | Aturan bisnis dan transaksi multi-tabel: peminjaman, pengembalian, pemeliharaan, perpindahan, hapus aset, import |
| Fungsi baca | Agregasi dashboard dan data laporan (`monitoring_*`, `report_*`) |
| Jobs | Tugas terjadwal (`pg_cron`) yang memanggil fungsi `job_*` |
| Edge Function | `admin-users`: membuat, mengubah, dan mereset akun (butuh `service_role`) |

### 4.2 Pembagian Cara Akses

| Jenis operasi | Cara | Alasan |
|---|---|---|
| Baca daftar dan detail | Query tabel (`from().select()`) | Sederhana, dilindungi RLS |
| CRUD data master, lisensi | Query tabel (`insert`, `update`, `delete`) | Tidak mengubah tabel lain, validasi cukup lewat constraint |
| Tambah dan ubah aset | Query tabel dengan `GRANT` per kolom | Kolom `status`, `kode_aset`, `location_id` (update), `pj_nama` (update), `deleted_at` tidak bisa disentuh |
| Mengubah status aset dan transaksi | **RPC** | Beberapa tabel berubah bersamaan, aturan harus selalu sama |
| Dashboard dan laporan | **RPC** baca | Agregasi di database, satu panggilan |
| Akun pengguna | **Edge Function** | Perlu `service_role` |
| Foto aset | **Storage** | File biner, dibatasi kebijakan bucket |

### 4.3 Daftar Modul

| Modul | Cakupan | FR Terkait |
|---|---|---|
| auth | Login, logout, sesi, ganti password, nama profil | FR-01, FR-04 |
| users | Kelola pengguna (Edge Function + tabel `profiles`) | FR-02, FR-03 |
| master | Kategori, lokasi, vendor | FR-05 s/d FR-07 |
| assets | CRUD, pencarian, QR, import, riwayat, perpindahan lokasi atau penanggung jawab | FR-08 s/d FR-14, FR-20 |
| loans | Catat peminjaman, pengembalian, penandaan overdue | FR-15 s/d FR-19 |
| maintenances | Tiket kerusakan, perbaikan, jadwal berkala | FR-21 s/d FR-24 |
| licenses | Lisensi software dan seat | FR-27 |
| monitoring | Data dashboard dan indikator | FR-25 s/d FR-30 |
| notifications | Notifikasi in-app dan email | FR-31, FR-32 |
| reports | Data laporan dan ekspor PDF/Excel | FR-33 s/d FR-35 |
| audit | Pencatatan dan penampilan log | FR-36, FR-37 |

## 5. Rancangan Database (ERD)

Berikut ringkasan relasi antar tabel. Kamus data lengkap (tipe kolom, null, index, aturan hapus) dan skrip SQL ada di `DATABASE.md`.

```mermaid
erDiagram
    PROFILE ||--o{ LOAN : "mencatat"
    PROFILE ||--o{ MAINTENANCE : "mencatat"
    PROFILE ||--o{ NOTIFICATION : "menerima"
    PROFILE ||--o{ AUDIT_LOG : "melakukan"
    PROFILE ||--o{ ASSET_TRANSFER : "memindahkan"
    CATEGORY ||--o{ ASSET : "mengelompokkan"
    LOCATION ||--o{ ASSET : "menempatkan"
    LOCATION ||--o{ ASSET_TRANSFER : "asal dan tujuan"
    VENDOR ||--o{ ASSET : "memasok"
    ASSET ||--o{ LOAN : "dipinjam"
    ASSET ||--o{ MAINTENANCE : "diperbaiki"
    ASSET ||--o{ ASSET_TRANSFER : "dipindahkan"
    ASSET ||--o{ LICENSE : "memiliki"

    PROFILE {
        uuid id PK
        string email UK
        enum role
        boolean is_active
    }
    CATEGORY {
        int id PK
        string nama_kategori UK
        int umur_ekonomis_tahun
    }
    LOCATION {
        int id PK
        string nama_lokasi
    }
    VENDOR {
        int id PK
        string nama
    }
    ASSET {
        int id PK
        string kode_aset UK
        int category_id FK
        int location_id FK
        int vendor_id FK
        string pj_nama
        date tgl_beli
        date garansi_sampai
        enum kondisi
        enum status
        timestamptz deleted_at
    }
    LICENSE {
        int id PK
        int asset_id FK
        int jumlah_seat
        int seat_terpakai
        date tgl_kedaluwarsa
    }
    LOAN {
        int id PK
        int asset_id FK
        string peminjam_nama
        date tgl_rencana_kembali
        enum status
        enum kondisi_kembali
    }
    MAINTENANCE {
        int id PK
        int asset_id FK
        enum jenis
        numeric biaya
        date jadwal_berikutnya
        enum status
    }
    ASSET_TRANSFER {
        int id PK
        int asset_id FK
        uuid moved_by FK
    }
    NOTIFICATION {
        int id PK
        uuid user_id FK
        string dedup_key UK
        boolean dibaca
    }
    AUDIT_LOG {
        int id PK
        uuid user_id FK
        string aksi
        jsonb detail
    }
```

**Catatan desain:**

- Tabel dan kolom memakai `snake_case`. Nama yang sama dipakai di SQL, respons Supabase, dan kode React.
- `assets` memakai soft delete lewat kolom `deleted_at`. Semua daftar aset menyaring `deleted_at is null`. RLS tetap mengizinkan membaca aset yang sudah dihapus agar riwayat di laporan dan peminjaman lama tetap terbaca.
- Relasi ke data master memakai `on delete restrict`. Master yang sudah dipakai **dinonaktifkan** (`is_active = false`), bukan dihapus.
- `licenses` boleh berdiri sendiri (tanpa aset) dan satu aset boleh memiliki beberapa lisensi.
- Peminjam dan penanggung jawab aset berupa **teks** (`peminjam_nama`, `pj_nama`), bukan akun, karena hanya Admin dan Staf TI yang punya akun.
- `asset_transfers` menyimpan riwayat perpindahan lokasi atau penanggung jawab aset (FR-20, FR-13).
- `notifications.dedup_key` bersifat unik agar job terjadwal tidak membuat notifikasi ganda.
- Index penting: `kode_aset`, `status`, `garansi_sampai`, `tgl_kedaluwarsa`, `(status, tgl_rencana_kembali)`, `(status, jadwal_berikutnya)`. Daftar lengkap ada di `DATABASE.md` bagian 6.

### Enum yang Dipakai

| Enum | Nilai |
|---|---|
| `app_role` | `ADMIN`, `STAF_TI` |
| `asset_status` | `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, `DIHAPUS` |
| `asset_condition` | `BAIK`, `CUKUP`, `RUSAK_RINGAN`, `RUSAK_BERAT` |
| `loan_status` | `BERJALAN`, `TERLAMBAT`, `DIKEMBALIKAN` |
| `maintenance_type` | `KOREKTIF`, `PREVENTIF` |
| `maintenance_status` | `DIJADWALKAN`, `DILAPORKAN`, `PROSES`, `SELESAI`, `DIBATALKAN` |
| `maintenance_result` | `BERHASIL`, `GAGAL` |

## 6. Status Aset dan Aturan Transisi

```mermaid
stateDiagram-v2
    [*] --> TERSEDIA: aset dibuat
    TERSEDIA --> DIPINJAM: create_loan
    DIPINJAM --> TERSEDIA: return_loan (kondisi baik atau cukup)
    DIPINJAM --> DALAM_PERBAIKAN: return_loan (kondisi rusak)
    TERSEDIA --> DALAM_PERBAIKAN: start_maintenance
    DALAM_PERBAIKAN --> TERSEDIA: complete_maintenance (berhasil)
    DALAM_PERBAIKAN --> RUSAK: complete_maintenance (gagal)
    DALAM_PERBAIKAN --> TERSEDIA: cancel_maintenance (tiket terakhir)
    RUSAK --> DIHAPUS: delete_asset (Admin)
    TERSEDIA --> DIHAPUS: delete_asset (Admin)
    DIHAPUS --> [*]
```

**Aturan penting:**

- Peminjaman hanya bisa dicatat jika status aset `TERSEDIA`. Aset `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, atau `DIHAPUS` tidak bisa dipinjam.
- Semua perubahan status dilakukan **hanya** lewat fungsi RPC (`create_loan`, `return_loan`, `start_maintenance`, `complete_maintenance`, `cancel_maintenance`, `delete_asset`). Kolom `status` tidak di-grant untuk `insert` dan `update` dari klien.
- Pengembalian hanya berlaku untuk peminjaman berstatus `BERJALAN` atau `TERLAMBAT`. Staf TI mengisi `kondisi_kembali`: jika `RUSAK_RINGAN` atau `RUSAK_BERAT`, aset menjadi `DALAM_PERBAIKAN` dan tiket pemeliharaan `KOREKTIF` dibuat otomatis, selain itu aset kembali `TERSEDIA`.
- Saat peminjaman dicatat, `pj_nama` aset diisi nama peminjam. Saat dikembalikan, `pj_nama` dikosongkan.
- Penyelesaian pemeliharaan dengan hasil `BERHASIL` mengembalikan aset ke `TERSEDIA`, sedangkan `GAGAL` membuat aset `RUSAK`. Aset `TERSEDIA` atau `RUSAK` dapat dihapus (soft delete) oleh Admin, aset `DIPINJAM` atau `DALAM_PERBAIKAN` tidak.
- Aset `DIPINJAM` tidak bisa dipindahkan atau mulai diperbaiki sebelum dikembalikan.
- Pemeliharaan `PREVENTIF` dibuat dengan status `DIJADWALKAN`. Saat dikerjakan statusnya menjadi `PROSES` dan aset menjadi `DALAM_PERBAIKAN`. Jika tiket dibatalkan dan tidak ada tiket terbuka lain, aset yang `DALAM_PERBAIKAN` kembali `TERSEDIA`.
- Satu fungsi RPC berjalan dalam satu transaksi database, sehingga perubahan tidak pernah setengah jalan. Baris aset dikunci (`for update`) agar dua staf tidak memproses aset yang sama bersamaan.

## 7. Autentikasi dan Otorisasi

### 7.1 Alur Login

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant FE as React
    participant AU as Supabase Auth
    participant DB as PostgREST + Database

    U->>FE: isi email dan password
    FE->>AU: signInWithPassword
    AU-->>FE: access token (JWT) + refresh token
    FE->>DB: select profil sendiri (peran, is_active)
    DB-->>FE: profil
    FE->>FE: simpan sesi dan profil di AuthContext
    FE->>DB: request berikutnya (header Authorization: Bearer JWT)
    DB->>DB: RLS + GRANT + pemeriksaan di fungsi
    DB-->>FE: data atau error
```

### 7.2 Pemeriksaan Hak Akses di Database

```sql
-- Dipakai di kebijakan RLS dan di awal setiap fungsi RPC
create or replace function public.is_active_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and is_active and role = 'ADMIN')
$$;
```

Fungsi RPC memulai dengan `if not public.is_active_staff() then raise exception 'Tidak punya akses' using errcode = 'PT403'; end if;`. Contoh lengkap ada di `DATABASE.md` bagian 9.3.

### 7.3 Matriks Hak Akses (RBAC)

| Fitur | Admin | Staf TI |
|---|:---:|:---:|
| Kelola pengguna (tambah, ubah, nonaktifkan, reset password) | ✔ | |
| Kelola master data | ✔ | ✔ |
| Tambah dan ubah aset, foto, perpindahan, import | ✔ | ✔ |
| Lihat aset | ✔ | ✔ |
| Hapus aset (soft delete) | ✔ | |
| Catat peminjaman dan pengembalian | ✔ | ✔ |
| Catat kerusakan, kelola pemeliharaan | ✔ | ✔ |
| Kelola lisensi | ✔ | ✔ |
| Dashboard dan monitoring | ✔ | ✔ |
| Laporan dan ekspor | ✔ | ✔ |
| Notifikasi (milik sendiri) | ✔ | ✔ |
| Lihat audit log | ✔ | |
| Jalankan pengecekan otomatis manual | ✔ | |

### 7.4 Sesi dan Nonaktivasi Pengguna

- Access token berumur 1 jam dan diperbarui otomatis dengan refresh token. Logout otomatis setelah 30 menit tidak aktif (sisi klien).
- Pengguna dinonaktifkan oleh Admin lewat Edge Function: `profiles.is_active = false` dan akun Auth di-ban. Sejak itu semua RLS dan RPC menolaknya walau token lama masih berlaku, dan token penyegar tidak bisa dipakai lagi.
- Pendaftaran mandiri dimatikan di pengaturan Auth. Akun hanya dibuat Admin.

## 8. Kontrak Akses Data

Daftar ringkas operasi. Detail parameter, hasil, dan validasi tiap operasi ada di `API.md`.

| Cara | Operasi | Fungsi | Akses |
|---|---|---|---|
| Auth | `signInWithPassword`, `signOut`, `updateUser` | Login, logout, ganti password | Publik (login), Login |
| Tabel | `profiles` select | Daftar pengguna | Admin |
| Tabel | `profiles` update (`nama`) | Ubah nama sendiri | Login |
| Edge Function | `admin-users` (`create`, `update`, `reset_password`) | Kelola akun | Admin |
| Tabel | `categories`, `locations`, `vendors` (CRUD) | Data master | Admin, Staf TI |
| Tabel | `assets` select, insert, update | Daftar, detail, tambah, ubah aset | Admin, Staf TI |
| RPC | `delete_asset` | Soft delete aset | Admin |
| Storage | bucket `asset-photos` | Foto aset | Admin, Staf TI (tulis), publik baca |
| Query | `loans`, `maintenances`, `asset_transfers` | Riwayat aset | Admin, Staf TI |
| RPC | `transfer_asset` | Pindah lokasi atau penanggung jawab | Admin, Staf TI |
| RPC | `import_assets` | Import CSV | Admin, Staf TI |
| Tabel | `loans` select | Daftar peminjaman | Admin, Staf TI |
| RPC | `create_loan`, `return_loan` | Catat peminjaman dan pengembalian | Admin, Staf TI |
| Tabel | `maintenances` select | Daftar tiket dan jadwal | Admin, Staf TI |
| RPC | `create_maintenance`, `start_maintenance`, `complete_maintenance`, `cancel_maintenance` | Siklus pemeliharaan | Admin, Staf TI |
| Tabel | `licenses` (CRUD) | Lisensi software | Admin, Staf TI |
| RPC | `monitoring_summary`, `monitoring_warranty_expiring`, `monitoring_license_expiring`, `monitoring_maintenance_overdue`, `monitoring_end_of_life`, `monitoring_trends` | Dashboard | Admin, Staf TI |
| Tabel | `notifications` select, update (`dibaca`) | Notifikasi sendiri | Admin, Staf TI |
| RPC | `report_assets`, `report_loans`, `report_maintenances`, `report_licenses` | Data laporan | Admin, Staf TI |
| Tabel | `audit_logs` select | Log aktivitas | Admin |
| RPC | `run_jobs` | Picu job manual untuk demo | Admin |

**Catatan operasi:**

- `DELETE` data master yang sudah dipakai ditolak database (`23503`). UI menampilkan pesan dan menawarkan menonaktifkan lewat `update({ is_active: false })`.
- `return_loan` menerima `p_kondisi_kembali` dan `p_catatan`.
- `transfer_asset` menerima lokasi tujuan dan atau penanggung jawab baru, menulis satu baris `asset_transfers`, lalu memperbarui aset dalam satu transaksi.
- `create_maintenance` dengan `p_jenis = 'PREVENTIF'` membuat jadwal berkala (status `DIJADWALKAN`, `p_jadwal_berikutnya` wajib).
- Tabel `licenses` memvalidasi `seat_terpakai` tidak melebihi `jumlah_seat` lewat constraint.
- Stock opname (FR-38) mencari aset lewat `assets` dengan `search = kode_aset`.
- Jumlah notifikasi belum dibaca dihitung dengan query `count` terpisah (`API.md` 10.1).

### 8.1 Bentuk Hasil dan Error

`supabase-js` mengembalikan `{ data, error }`. Fungsi RPC mengembalikan `jsonb` berkunci `snake_case`. Error kustom dari fungsi memakai `errcode` `PT400`, `PT403`, `PT404`, `PT409` yang dipetakan PostgREST menjadi status HTTP yang sama. Daftar lengkap ada di `API.md` bagian 1.

### 8.2 Kode HTTP

| Kode | Arti |
|---|---|
| 200 / 201 | Sukses / dibuat |
| 400 | Input tidak valid (`PT400`, constraint `check`) |
| 401 | Belum login, sesi tidak valid, atau akses anonim |
| 403 | Peran tidak punya akses (`PT403`, `42501`) |
| 404 | Data tidak ditemukan (`PT404`) |
| 409 | Konflik (aset tidak tersedia, data sudah ada, master masih dipakai) |
| 429 | Terlalu banyak percobaan login (rate limit Auth) |
| 500 | Kesalahan server |

## 9. Alur Proses Utama

### 9.1 Peminjaman Aset

```mermaid
sequenceDiagram
    actor T as Staf TI
    participant FE as React
    participant DB as RPC create_loan
    participant TB as Tabel

    T->>FE: pilih aset TERSEDIA, isi form Catat Peminjaman
    FE->>DB: rpc create_loan(...)
    DB->>DB: cek is_active_staff()
    DB->>TB: select assets for update (kunci baris)
    DB->>DB: cek status = TERSEDIA
    DB->>TB: insert loans (BERJALAN)
    DB->>TB: update assets (DIPINJAM, pj_nama)
    DB->>TB: insert audit_logs (CREATE_LOAN)
    DB-->>FE: { loan, asset }
    Note over DB,TB: seluruh langkah dalam satu transaksi
    FE->>FE: invalidate cache loans, assets, monitoring
```

Peminjam tidak punya akun dan tidak ikut dalam alur. Saat aset dikembalikan, Staf TI memanggil `return_loan` (`DATABASE.md` bagian 9.4).

### 9.2 Laporan Kerusakan dan Perbaikan

```mermaid
sequenceDiagram
    actor T as Staf TI
    participant DB as RPC maintenance
    participant TB as Tabel

    T->>DB: create_maintenance (KOREKTIF, pelapor_nama)
    DB->>TB: insert maintenances (DILAPORKAN), audit
    T->>DB: start_maintenance
    DB->>TB: maintenances PROSES + assets DALAM_PERBAIKAN, audit
    T->>DB: complete_maintenance (hasil, tindakan, biaya)
    DB->>TB: maintenances SELESAI + assets TERSEDIA atau RUSAK, audit
```

### 9.3 Kode Aset Otomatis

Format `AST-{tahun}-{urutan 4 digit}`, contoh `AST-2026-0001`.

- Dibuat oleh trigger `BEFORE INSERT` pada `assets`, memakai tabel `asset_counters` (`insert ... on conflict do update ... returning`).
- Baris penghitung terkunci selama transaksi, sehingga dua aset yang dibuat bersamaan tidak mendapat nomor yang sama.
- Kolom `kode_aset` bersifat unik di database sebagai pengaman terakhir, dan klien tidak boleh mengirimnya.

## 10. Pemantauan, Notifikasi, dan Scheduler

Pemantauan berbasis **data dan jadwal**, bukan monitoring jaringan real-time (sesuai ruang lingkup PRD).

### 10.1 Job Terjadwal (pg_cron)

| Job | Jadwal (WIB) | Fungsi | FR |
|---|---|---|---|
| `markOverdueLoans` | Harian 00.10 | Ubah peminjaman lewat batas menjadi `TERLAMBAT`, kirim notifikasi | FR-19, FR-31 |
| `checkWarrantyExpiry` | Harian 07.00 | Notifikasi garansi habis dalam 30 hari | FR-26, FR-31 |
| `checkLicenseExpiry` | Harian 07.05 | Notifikasi lisensi kedaluwarsa dalam 30 hari | FR-27, FR-31 |
| `checkMaintenanceSchedule` | Harian 07.10 | Notifikasi servis `DIJADWALKAN` yang jatuh tempo atau terlewat | FR-23, FR-28, FR-31 |
| `checkEndOfLife` | Mingguan (Senin 07.15) | Notifikasi aset mendekati akhir umur ekonomis | FR-29 |

**Aturan:**

- `pg_cron` memakai UTC, sehingga jam WIB dikurangi 7 jam saat didaftarkan (`DATABASE.md` bagian 9.8).
- Setiap job aman dijalankan berulang (idempotent): notifikasi dibuat dengan `dedup_key` unik (contoh `WARRANTY:{asset_id}:{garansi_sampai}:{user_id}`) dan `on conflict do nothing`. Pola `dedup_key` lengkap ada di `DATABASE.md` bagian 8.
- Job adalah fungsi `public.job_*()` yang **tidak** bisa dipanggil klien. Admin memicunya manual lewat RPC `run_jobs` (berguna saat demo atau saat proyek sempat dijeda).

### 10.2 Indikator Akhir Masa Pakai

`umur = hari_ini - tgl_beli`, dibandingkan dengan `umur_ekonomis_tahun` dari kategori. Aset yang sudah mencapai **90 persen atau lebih** dari umur ekonomis ditandai "mendekati akhir masa pakai". Rumus sama di database (`monitoring_end_of_life`) dan frontend (`hitungUmur`).

### 10.3 Notifikasi

- Notifikasi disimpan di tabel `notifications` dan dikirim ke semua Admin dan Staf TI aktif oleh fungsi `notify_staff`.
- Frontend memperbarui lewat **polling** TanStack Query (tiap 30 detik, berhenti saat tab tidak aktif) dan menampilkan badge jumlah belum dibaca. Cukup untuk skala tugas kuliah. Supabase Realtime bisa menggantikannya sebagai opsi (lihat bagian 20).
- Email (opsional) lewat Edge Function dan layanan email untuk kejadian penting (peminjaman terlambat, garansi segera habis).

### 10.4 Dashboard

- RPC `monitoring_summary` menghitung agregat (`count`, `group by`) langsung di database dan mengembalikan satu objek `jsonb`.
- TanStack Query meng-cache hasilnya 60 detik agar ringan.
- Grafik tren pengadaan dan biaya pemeliharaan dihitung per bulan dari `tgl_beli` dan `maintenances.biaya` oleh `monitoring_trends`, dengan bulan kosong diisi 0.

## 11. Penyimpanan File

| Jenis | Lokasi | Catatan |
|---|---|---|
| Foto aset | Supabase Storage, bucket `asset-photos` (path `assets/{id}/{acak}.jpg`) | Maksimal 2 MB, jpg atau png. Hanya Admin dan Staf TI aktif yang boleh menulis. Bucket dapat dibaca publik |
| File import | Dibaca di browser (papaparse), tidak diunggah | Hanya baris hasil parse yang dikirim ke `import_assets` |
| File ekspor | Dibuat di browser dari data RPC | Tidak disimpan di server |
| QR code | Dibuat di frontend (`qrcode.react`) dari URL detail aset | Tidak disimpan |

Penyimpanan di Supabase Storage tidak hilang saat redeploy frontend.

## 12. Import dan Ekspor Data

**Import (FR-14):**

1. Staf TI memilih file CSV.
2. Browser mem-parse file dengan papaparse dan menampilkan jumlah baris.
3. Baris dikirim ke RPC `import_assets`, yang memvalidasi tiap baris.
4. Baris valid disimpan dalam satu transaksi, baris tidak valid dikumpulkan.
5. Hasil berisi jumlah berhasil dan daftar baris gagal beserta alasannya.

**Ekspor (FR-34):**

- Pratinjau, Excel, dan PDF memakai **satu sumber data**: hasil RPC `report_*` dengan filter yang sama, jadi isinya selalu konsisten.
- Excel dibuat dengan `exceljs`, PDF dengan `jspdf` + `jspdf-autotable`. Keduanya dimuat dinamis hanya di halaman Laporan.

## 13. Keamanan

| Ancaman | Mitigasi |
|---|---|
| Password bocor | Hash password dikelola Supabase Auth (bcrypt), tidak ada kolom password di tabel aplikasi |
| Pencurian token (XSS) | React meng-escape output, tanpa `dangerouslySetInnerHTML`, header CSP di hosting. Token berumur pendek, hak akses tetap dibatasi RLS |
| CSRF | Token dikirim lewat header `Authorization`, bukan cookie, sehingga CSRF tidak berlaku |
| SQL Injection | PostgREST memakai parameter binding. Fungsi memakai variabel, bukan SQL dinamis yang menggabungkan string |
| Akses tidak sah ke data | RLS aktif di semua tabel, `anon` tanpa hak, `GRANT` per kolom, pemeriksaan peran di awal setiap fungsi |
| Eskalasi lewat fungsi `security definer` | `set search_path = ''`, nama objek lengkap, `revoke execute` dari `public` dan `anon`, hanya fungsi yang perlu yang di-grant ke `authenticated` |
| Pengubahan status aset dari browser | Kolom `status` tidak di-grant, status hanya berubah lewat RPC |
| Brute force login | Rate limit bawaan Supabase Auth |
| `service_role` bocor | Hanya ada di Edge Function dan skrip seed lokal, tidak pernah di `client/` atau Git |
| Upload berbahaya | Bucket membatasi tipe MIME dan ukuran, nama file diacak, kebijakan tulis hanya untuk staf aktif |
| Pendaftaran liar | Sign-up mandiri dimatikan, akun dibuat Admin |
| Penelusuran aksi | Audit log untuk create, update, delete, peminjaman, pemeliharaan, reset password, dan job |
| Pencarian merusak filter | Input pencarian dibersihkan oleh `escapeLike` sebelum masuk `.or()` |
| Rahasia bocor | `.env` masuk `.gitignore`, hanya kunci `anon` di frontend |

## 14. Penanganan Error dan Logging

- Semua error dari Supabase diubah menjadi `AppError(message, status, code)` oleh `lib/errors.js` sebelum sampai ke hook.
- Error kustom dari fungsi (`PT###`) sudah berbahasa Indonesia dan ditampilkan apa adanya. Error constraint (`23505`, `23503`, `23514`) dipetakan ke pesan berdasarkan nama constraint (`API.md` 1.6).
- Error validasi dari Edge Function berisi `errors[]` per field dan dipetakan ke form lewat `form.setError`.
- Error tak terduga (5xx, jaringan) ditampilkan sebagai pesan umum dengan tombol "Coba lagi", tanpa detail teknis.
- Di frontend, hasil aksi ditampilkan lewat toast (Sonner) dan alert di form.
- Log server tersedia di dashboard Supabase (Logs untuk Postgres, Auth, dan Edge Function).

## 15. Konvensi Kode

| Hal | Aturan |
|---|---|
| Penamaan berkas SQL | `YYYYMMDDHHMMSS_topik.sql` (dibuat `supabase migration new`) |
| Penamaan fungsi SQL | `snake_case` kata kerja (`create_loan`), job `job_*`, baca `monitoring_*` dan `report_*`, parameter `p_*` |
| Penamaan komponen React | PascalCase (`AssetTable.jsx`) |
| Penamaan field | `snake_case` di database, API, dan kode (`kode_aset`, `tgl_beli`) |
| Konstanta | Status, peran, dan enum disimpan di satu file `lib/constants.js` |
| Fungsi SQL | Satu-satunya tempat logika bisnis dan transaksi |
| Halaman React | Tanpa pemanggilan `supabase` langsung dan tanpa logika bisnis |
| Commit | Pesan singkat dan jelas, satu fitur per branch (`feature/loans`) |

## 16. Strategi Pengujian

| Jenis | Fokus | Alat |
|---|---|---|
| Uji database | RLS, `GRANT`, RPC, trigger, constraint, job idempotent | pgTAP (`supabase test db`) |
| Uji unit frontend | `hitungUmur`, `escapeLike`, `toAppError`, format | Vitest |
| Uji manual (black box) | Skenario sesuai kriteria penerimaan PRD per peran | Tabel skenario uji |
| Data uji | Seeder: akun per peran, kategori, lokasi, belasan aset dengan variasi status dan tanggal | `supabase/seed.sql`, `scripts/seed-users.js` |

**Skenario kritis yang wajib diuji:**

1. Pengguna tanpa login dan Staf TI tidak bisa mengakses data atau operasi yang bukan haknya (pengguna, audit log, hapus aset, job).
2. Aset berstatus `DIPINJAM` tidak bisa dipinjam lagi, dan dua pencatatan bersamaan untuk aset yang sama hanya satu yang berhasil.
3. Setelah peminjaman dicatat, status aset berubah otomatis.
4. Setelah pengembalian, aset kembali `TERSEDIA` (atau masuk perbaikan jika rusak).
5. Status aset tidak bisa diubah lewat update langsung dari klien.
6. Garansi yang tinggal 30 hari muncul di dashboard dan notifikasi, dan job tidak membuat notifikasi ganda.
7. Ekspor Excel dan PDF isinya sesuai filter.

## 17. Deployment

```mermaid
flowchart LR
    DEV["Developer (git push)"] --> GH["GitHub"]
    GH -->|"auto deploy"| VC["Vercel / Netlify: React build"]
    DEV -->|"supabase db push, functions deploy"| SUPA["Supabase Cloud: Postgres, Auth, Storage, Edge Function, pg_cron"]
    USER["Pengguna (Browser)"] --> VC
    USER -->|"HTTPS (supabase-js)"| SUPA
```

**Lingkungan:**

| Lingkungan | Keterangan |
|---|---|
| Development | Client di `localhost:5173`, Supabase lokal lewat Docker (API `54321`, Studio `54323`) |
| Demo / Production | Frontend di Vercel atau Netlify, backend di proyek Supabase Cloud, HTTPS |

**Hal yang perlu diatur saat deploy:**

- Di dashboard Supabase Auth: matikan sign-up mandiri, isi **Site URL** dan **Redirect URLs** dengan domain frontend, dan pastikan masa berlaku JWT 3600 detik.
- Aktifkan ekstensi `pg_cron` (migrasi jadwal).
- Frontend memakai `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` production.
- Tambahkan aturan **rewrite SPA** ke `index.html` agar rute seperti `/assets/12` tidak 404 saat di-refresh.

**Langkah deploy singkat:**

1. Push ke GitHub.
2. Buat proyek Supabase, lalu `supabase link --project-ref <ref>` dan `supabase db push` (menerapkan semua migrasi).
3. `supabase functions deploy admin-users`.
4. Buat akun Admin pertama (skrip seed dengan `service_role`, atau dari dashboard Auth lalu isi `profiles`) dan ganti password bawaan.
5. Deploy frontend dengan environment variable production.
6. Uji login, satu alur peminjaman dan pengembalian, satu ekspor, dan satu `run_jobs`.

**Backup:** `supabase db dump` berkala dan sebelum demo. Foto ada di Storage dan ikut backup proyek sesuai paket.

## 18. Keputusan Arsitektur (ADR Ringkas)

| No | Keputusan | Alasan | Alternatif |
|---|---|---|---|
| 1 | SPA React + Supabase (BaaS) | Tidak perlu membangun dan meng-host server sendiri, auth, storage, dan jadwal tersedia | Server Express + ORM terpisah |
| 2 | Logika bisnis di fungsi SQL (RPC) | Satu transaksi per aksi, tidak bisa dilewati dari browser | Logika di klien, atau server terpisah |
| 3 | RLS + `GRANT` per kolom | Hak akses ditegakkan database, status aset terlindungi | Hanya menyembunyikan menu di UI |
| 4 | JavaScript (bukan TypeScript) | Belum belajar TypeScript, mengurangi beban belajar | TypeScript |
| 5 | Supabase Auth, sesi di `supabase-js` | Hash password, JWT, refresh, dan rate limit sudah tersedia | Auth buatan sendiri |
| 6 | Dua peran (Admin dan Staf TI), peminjam tanpa akun | Pengguna sistem hanya tim TI, alur lebih sederhana | Peran Manajer dan Karyawan dengan persetujuan |
| 7 | `pg_cron` untuk job | Berjalan di dalam database, tanpa infrastruktur tambahan | Worker terpisah |
| 8 | Polling untuk notifikasi | Sederhana, cukup untuk skala tugas | Supabase Realtime |
| 9 | Soft delete untuk aset | Riwayat tetap utuh untuk audit | Hard delete |
| 10 | Tailwind + shadcn/ui | Komponen aksesibel yang kodenya dimiliki proyek, mengikuti token `DESIGN.md` | Pustaka komponen siap pakai |
| 11 | Master data dinonaktifkan, bukan dihapus (`is_active`) | Menjaga integritas riwayat aset | Hapus fisik dengan cascade |
| 12 | `dedup_key` unik pada notifikasi | Job terjadwal aman dijalankan ulang | Cek manual sebelum insert |
| 13 | Laporan dibuat di browser dari data RPC | Tanpa server pembuat PDF, pratinjau dan ekspor satu sumber data | Edge Function pembuat PDF |
| 14 | Satu Edge Function (`admin-users`) | Hanya operasi akun yang butuh `service_role` | Semua lewat Edge Function |
| 15 | Migrasi SQL di repo (Supabase CLI) | Skema terversi dan dapat diulang di lokal dan production | Mengubah skema lewat dashboard |

## 19. Pemetaan Arsitektur ke Prioritas Fitur

| Prioritas (MoSCoW) | Komponen yang Dibangun |
|---|---|
| **Must have** | auth + RBAC (RLS), master, assets (CRUD), loans, maintenances, monitoring (dashboard), reports |
| **Should have** | notifications + jobs (garansi, lisensi, overdue), QR code, audit log, ekspor PDF/Excel, licenses |
| **Could have** | import CSV, email notifikasi, stock opname (scan QR) |
| **Won't have** | monitoring jaringan real-time, mobile native, integrasi ERP, akun peminjam dan alur persetujuan |

**Urutan pengerjaan yang disarankan** (rincian tugas per fase ada di `TASKS.md`):

1. Setup proyek, Supabase lokal, skema, fungsi pembantu, RLS, dan seeder.
2. Auth (login, profil, peran) dan layout frontend.
3. Master data lalu CRUD aset (dengan filter dan pencarian).
4. Peminjaman lalu pemeliharaan (termasuk aturan status).
5. Dashboard dan laporan.
6. Notifikasi dan scheduler, audit log, QR code.
7. Fitur opsional (import, email, stock opname), pengujian, dokumentasi, demo.

## 20. Pengembangan Lanjutan

- Monitoring perangkat real-time lewat agent ringan (ping atau heartbeat) yang mengirim status ke tabel atau Edge Function.
- Migrasi bertahap ke TypeScript (termasuk tipe dari skema database) setelah dasar-dasar dikuasai.
- Notifikasi real-time dengan Supabase Realtime menggantikan polling.
- Peran tambahan (misal Manajer), akun peminjam, dan alur pengajuan serta persetujuan, dengan menambah nilai `app_role`, kebijakan RLS, dan tabel terkait.
- Tabel `borrowers` agar data peminjam dapat dipakai ulang.
- Integrasi SSO (Google Workspace) lewat penyedia OAuth Supabase Auth.
- Aplikasi mobile atau PWA untuk scan QR di lapangan.
