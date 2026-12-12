# DATABASE: SIAT (Sistem Informasi Aset TI)

Dokumen ini menjelaskan rancangan database SIAT berdasarkan `PRD.md`, `ARCHITECTURE.md`, dan `TECH_STACK.md` (PostgreSQL di Supabase). Dokumen ini adalah **acuan utama** untuk struktur tabel, enum, aturan akses (RLS), dan fungsi SQL; `PRD.md` bagian 9 dan `ARCHITECTURE.md` bagian 5 memuat ringkasannya. Kontrak pemanggilan dari frontend (query, RPC, Edge Function) ada di `API.md`, dan tampilan datanya di `DESIGN.md`. Urutan pembuatan skema dan seeder ada di `TASKS.md` (Fase 1).

Versi 2.3 | Status: Draft

## 1. Ringkasan

| Hal | Keputusan |
|---|---|
| DBMS | PostgreSQL (disediakan Supabase) |
| Migrasi | Supabase CLI, berkas SQL di `supabase/migrations/` |
| Jumlah tabel | 12 tabel di schema `public` |
| Primary key | `profiles.id` bertipe `uuid` (sama dengan `auth.users.id`). Tabel lain `integer generated always as identity` |
| Penamaan di database, respons API, dan kode | `snake_case`, tabel jamak (`assets`, `tgl_beli`). Tidak ada pemetaan nama |
| Nama enum | `snake_case` untuk tipenya (`asset_status`), nilai `UPPER_SNAKE` (`DALAM_PERBAIKAN`) |
| Soft delete | Hanya tabel `assets` (kolom `deleted_at`) |
| Timestamp | `created_at` dan `updated_at` bertipe `timestamptz` di hampir semua tabel |
| Tanggal tanpa jam | Tipe `date`, dikirim dan diterima sebagai string `YYYY-MM-DD` |
| "Hari ini" | `public.today_wib()` (zona Asia/Jakarta), bukan `current_date` (UTC) |
| Akses data | Row Level Security (RLS) aktif di semua tabel, ditambah `GRANT` per kolom |
| Perubahan multi-tabel | Fungsi SQL (RPC): satu pemanggilan fungsi = satu transaksi |
| Audit | Fungsi `write_audit` dan trigger, tabel `audit_logs` append-only |
| Jadwal | `pg_cron` memanggil fungsi `job_*` |

**Keputusan rancangan:**

| Keputusan | Alasan |
|---|---|
| Tabel `asset_transfers` | FR-20 dan FR-13 butuh riwayat perpindahan lokasi atau penanggung jawab aset |
| `licenses.asset_id` opsional dan boleh banyak per aset | Lisensi bisa berdiri sendiri (misal lisensi Office untuk 50 seat) atau terikat ke satu perangkat |
| `notifications.dedup_key` unik | Job terjadwal bisa dijalankan berulang tanpa membuat notifikasi ganda |
| `notifications.ref_type` dan `ref_id` | Notifikasi bisa mengarah ke data terkait (aset, peminjaman, dst) |
| Status `DIJADWALKAN` di `maintenance_status` | FR-23: jadwal servis berkala dibuat sebelum dikerjakan |
| `loans.peminjam_nama`, `peminjam_unit`, `peminjam_kontak` | Peminjam tidak punya akun, identitasnya dicatat langsung pada transaksi |
| `assets.pj_nama` berupa teks | Penanggung jawab atau pemegang aset adalah nama orang, bukan akun login |
| `maintenances.pelapor_nama` dan `hasil` | Pelapor kerusakan bukan pengguna sistem, dan hasil perbaikan menentukan status aset berikutnya |
| `asset_counters` | Penghitung kode aset per tahun yang aman terhadap pembuatan aset bersamaan |
| Indeks unik parsial pada `loans` | Database sendiri menolak dua peminjaman aktif untuk satu aset |
| `is_active` di tabel master dan `profiles` | Data yang sudah dipakai dinonaktifkan, tidak dihapus |

## 2. Diagram ERD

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
        string nama
        string email UK
        enum role
        boolean is_active
    }
    CATEGORY {
        int id PK
        string nama_kategori UK
        int umur_ekonomis_tahun
        boolean is_active
    }
    LOCATION {
        int id PK
        string nama_lokasi
        string departemen
        boolean is_active
    }
    VENDOR {
        int id PK
        string nama
        string kontak
        text alamat
        boolean is_active
    }
    ASSET {
        int id PK
        string kode_aset UK
        string nama
        int category_id FK
        int location_id FK
        int vendor_id FK
        string pj_nama
        date tgl_beli
        numeric harga
        date garansi_sampai
        enum kondisi
        enum status
        timestamptz deleted_at
    }
    LICENSE {
        int id PK
        int asset_id FK
        string nama_software
        int jumlah_seat
        int seat_terpakai
        date tgl_kedaluwarsa
    }
    LOAN {
        int id PK
        int asset_id FK
        string peminjam_nama
        date tgl_pinjam
        date tgl_rencana_kembali
        date tgl_kembali
        enum status
        enum kondisi_kembali
        uuid created_by FK
    }
    MAINTENANCE {
        int id PK
        int asset_id FK
        uuid reported_by FK
        string pelapor_nama
        enum jenis
        numeric biaya
        date jadwal_berikutnya
        enum hasil
        enum status
    }
    ASSET_TRANSFER {
        int id PK
        int asset_id FK
        int from_location_id FK
        int to_location_id FK
        string from_pj_nama
        string to_pj_nama
        uuid moved_by FK
    }
    NOTIFICATION {
        int id PK
        uuid user_id FK
        string tipe
        boolean dibaca
        string dedup_key UK
    }
    AUDIT_LOG {
        int id PK
        uuid user_id FK
        string aksi
        string tabel
        text record_id
        jsonb detail
    }
```

`asset_counters` (penghitung kode aset) berdiri sendiri dan tidak digambar.

## 3. Enum

| Enum | Nilai | Keterangan |
|---|---|---|
| `app_role` | `ADMIN`, `STAF_TI` | Peran pengguna (RBAC) |
| `asset_status` | `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, `DIHAPUS` | Status operasional aset |
| `asset_condition` | `BAIK`, `CUKUP`, `RUSAK_RINGAN`, `RUSAK_BERAT` | Kondisi fisik aset |
| `loan_status` | `BERJALAN`, `TERLAMBAT`, `DIKEMBALIKAN` | Siklus peminjaman |
| `maintenance_type` | `KOREKTIF`, `PREVENTIF` | Perbaikan karena rusak atau servis berkala |
| `maintenance_status` | `DIJADWALKAN`, `DILAPORKAN`, `PROSES`, `SELESAI`, `DIBATALKAN` | Siklus pemeliharaan |
| `maintenance_result` | `BERHASIL`, `GAGAL` | Hasil pemeliharaan yang selesai |

Nilai antar enum **tidak ada yang sama** (kecuali yang memang sengaja dipisah per tipe), sehingga frontend cukup memakai satu peta label dan ikon untuk semua badge (`DESIGN.md` bagian 7.8).

**Beda `status` dan `kondisi` pada aset:** `status` menjawab "aset ini sedang apa" (tersedia, dipinjam, diperbaiki), sedangkan `kondisi` menjawab "fisiknya bagaimana" (baik, rusak ringan). Aset bisa `TERSEDIA` dengan kondisi `CUKUP`.

## 4. Kamus Data

### 4.1 `profiles`

Profil aplikasi untuk setiap akun di Supabase Auth. Password disimpan oleh Supabase Auth di `auth.users`, **tidak ada di tabel ini**.

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | uuid, PK, FK ke `auth.users(id)` | Tidak | `on delete cascade` |
| nama | varchar(100) | Tidak | Nama lengkap |
| email | varchar(150), unik | Tidak | Salinan email login untuk ditampilkan. Dijaga sinkron oleh Edge Function `admin-users` |
| role | enum `app_role` | Tidak | Default `STAF_TI` |
| is_active | boolean | Tidak | Default `true`. Pengguna nonaktif ditolak oleh RLS dan fungsi (FR-03) |
| created_at, updated_at | timestamptz | Tidak | |

### 4.2 `categories`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK, identity | Tidak | |
| nama_kategori | varchar(100), unik | Tidak | Laptop, PC, Server, Switch, Router, Printer, Lisensi Software, dst |
| umur_ekonomis_tahun | integer | Tidak | Default 4, antara 1 dan 30. Dipakai untuk indikator akhir masa pakai (FR-29) |
| is_active | boolean | Tidak | Default `true` |
| created_at, updated_at | timestamptz | Tidak | |

### 4.3 `locations`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| nama_lokasi | varchar(100) | Tidak | Ruangan atau gedung |
| departemen | varchar(100) | Ya | Departemen pemilik lokasi |
| is_active | boolean | Tidak | Default `true` |
| created_at, updated_at | timestamptz | Tidak | |

### 4.4 `vendors`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| nama | varchar(150) | Tidak | Nama vendor atau supplier |
| kontak | varchar(100) | Ya | Telepon atau email |
| alamat | text | Ya | |
| is_active | boolean | Tidak | Default `true` |
| created_at, updated_at | timestamptz | Tidak | |

### 4.5 `assets`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| kode_aset | varchar(30), unik | Tidak | Diisi **otomatis oleh trigger**, format `AST-2026-0001` (FR-09). Klien tidak boleh mengirimnya |
| nama | varchar(150) | Tidak | Contoh: "Laptop Dell Latitude 5420" |
| category_id | integer, FK ke `categories` | Tidak | `restrict` |
| location_id | integer, FK ke `locations` | Tidak | `restrict`. Setelah dibuat, hanya berubah lewat `transfer_asset` |
| vendor_id | integer, FK ke `vendors` | Ya | `restrict` |
| pj_nama | varchar(100) | Ya | Penanggung jawab atau pemegang saat ini (teks). Setelah dibuat, hanya berubah lewat `transfer_asset`, `create_loan`, atau `return_loan` |
| merek | varchar(100) | Ya | |
| model | varchar(100) | Ya | |
| serial_number | varchar(100) | Ya | Diberi index (tidak dibuat unik agar aman terhadap data lama dan soft delete) |
| tgl_beli | date | Tidak | Dasar hitung umur aset. Tidak boleh di masa depan |
| harga | numeric(15,2) | Tidak | Default 0, tidak negatif |
| garansi_sampai | date | Ya | Dasar notifikasi garansi (FR-26). Tidak boleh sebelum `tgl_beli` |
| kondisi | enum `asset_condition` | Tidak | Default `BAIK` |
| status | enum `asset_status` | Tidak | Default `TERSEDIA`. **Hanya berubah lewat fungsi RPC** |
| spesifikasi | text | Ya | |
| foto | varchar(255) | Ya | Path objek di bucket Storage `asset-photos` |
| deleted_at | timestamptz | Ya | Soft delete oleh `delete_asset`. `NULL` berarti aktif (FR-08) |
| created_at, updated_at | timestamptz | Tidak | |

### 4.6 `asset_counters`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| tahun | integer, PK | Tidak | Tahun pendaftaran aset (zona WIB) |
| terakhir | integer | Tidak | Nomor urut terakhir yang dipakai pada tahun itu. Default 0 |

Tidak ada akses langsung dari klien. Hanya trigger `assets_before_insert` yang menulisnya.

### 4.7 `licenses`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| asset_id | integer, FK ke `assets` | Ya | Opsional. Isi jika lisensi terikat ke satu perangkat. `set null` |
| nama_software | varchar(150) | Tidak | Contoh: "Microsoft Office 2021" |
| jenis | varchar(50) | Ya | Contoh: perpetual, subscription, OEM |
| jumlah_seat | integer | Tidak | Default 1, minimal 1 |
| seat_terpakai | integer | Tidak | Default 0. Constraint: tidak negatif dan tidak melebihi `jumlah_seat` |
| tgl_kedaluwarsa | date | Ya | `NULL` untuk lisensi tanpa batas waktu |
| keterangan | text | Ya | |
| created_at, updated_at | timestamptz | Tidak | |

### 4.8 `loans`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| asset_id | integer, FK ke `assets` | Tidak | `restrict` |
| peminjam_nama | varchar(100) | Tidak | Nama peminjam (bukan akun) |
| peminjam_unit | varchar(100) | Ya | Unit, bagian, atau departemen peminjam |
| peminjam_kontak | varchar(100) | Ya | Telepon atau email peminjam |
| tgl_pinjam | date | Tidak | Default hari ini (WIB). Tidak boleh di masa depan |
| tgl_rencana_kembali | date | Tidak | Batas pengembalian, dasar deteksi overdue. Tidak boleh sebelum `tgl_pinjam` |
| tgl_kembali | date | Ya | Tanggal kembali aktual. Tidak boleh sebelum `tgl_pinjam` |
| status | enum `loan_status` | Tidak | Default `BERJALAN` |
| keperluan | text | Ya | Alasan peminjaman |
| catatan | text | Ya | Catatan Staf TI (kondisi saat kembali, dll) |
| kondisi_kembali | enum `asset_condition` | Ya | Diisi saat pengembalian |
| created_by | uuid, FK ke `profiles` | Ya | Staf yang mencatat peminjaman. `set null` |
| returned_by | uuid, FK ke `profiles` | Ya | Staf yang mencatat pengembalian. `set null` |
| created_at, updated_at | timestamptz | Tidak | |

Satu aset hanya boleh memiliki **satu** peminjaman berstatus `BERJALAN` atau `TERLAMBAT` (indeks unik parsial).

### 4.9 `maintenances`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| asset_id | integer, FK ke `assets` | Tidak | `restrict` |
| reported_by | uuid, FK ke `profiles` | Ya | Staf yang mencatat tiket atau jadwal. `set null` |
| pelapor_nama | varchar(100) | Ya | Nama orang yang melaporkan kerusakan (teks) |
| jenis | enum `maintenance_type` | Tidak | `KOREKTIF` (tiket kerusakan) atau `PREVENTIF` (servis berkala) |
| deskripsi | text | Tidak | Keluhan atau rencana servis |
| tindakan | text | Ya | Tindakan perbaikan yang dilakukan (FR-22) |
| teknisi | varchar(100) | Ya | Nama teknisi internal atau vendor |
| biaya | numeric(15,2) | Tidak | Default 0, tidak negatif |
| tgl_mulai | date | Ya | |
| tgl_selesai | date | Ya | Tidak boleh sebelum `tgl_mulai` |
| jadwal_berikutnya | date | Ya | Tanggal jatuh tempo servis berkala (FR-23) |
| hasil | enum `maintenance_result` | Ya | Diisi saat selesai |
| status | enum `maintenance_status` | Tidak | Default `DILAPORKAN` |
| created_at, updated_at | timestamptz | Tidak | |

### 4.10 `asset_transfers`

Riwayat perpindahan lokasi atau penanggung jawab aset (FR-13, FR-20).

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| asset_id | integer, FK ke `assets` | Tidak | `restrict` |
| from_location_id | integer, FK ke `locations` | Ya | Lokasi asal. `restrict` |
| to_location_id | integer, FK ke `locations` | Ya | Lokasi tujuan. `restrict` |
| from_pj_nama | varchar(100) | Ya | Penanggung jawab lama |
| to_pj_nama | varchar(100) | Ya | Penanggung jawab baru |
| moved_by | uuid, FK ke `profiles` | Ya | Staf yang mencatat. `set null` |
| alasan | varchar(255) | Ya | |
| created_at | timestamptz | Tidak | Waktu perpindahan |

### 4.11 `notifications`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| user_id | uuid, FK ke `profiles` | Tidak | Penerima. `cascade` |
| tipe | varchar(50) | Tidak | `LOAN_OVERDUE`, `MAINTENANCE_DUE`, `WARRANTY_EXPIRING`, `LICENSE_EXPIRING`, `END_OF_LIFE` |
| pesan | varchar(255) | Tidak | Teks yang tampil |
| ref_type | varchar(30) | Ya | Jenis data terkait: `asset`, `loan`, `maintenance`, `license` |
| ref_id | integer | Ya | ID data terkait (untuk link dari notifikasi) |
| dedup_key | varchar(150), unik | Ya | Kunci pencegah duplikat dari job terjadwal (lihat bagian 8) |
| dibaca | boolean | Tidak | Default `false` |
| created_at | timestamptz | Tidak | |

### 4.12 `audit_logs`

| Kolom | Tipe | Null | Keterangan |
|---|---|---|---|
| id | integer, PK | Tidak | |
| user_id | uuid, FK ke `profiles` | Ya | Pelaku. `set null`. `NULL` untuk aksi sistem (job) |
| aksi | varchar(50) | Tidak | Contoh: `CREATE_ASSET`, `CREATE_LOAN`, `RESET_PASSWORD` |
| tabel | varchar(50) | Tidak | Nama tabel yang berubah |
| record_id | text | Ya | ID baris yang berubah (integer atau UUID dalam representasi text) |
| detail | jsonb | Ya | Data sebelum dan sesudah, atau ringkasan perubahan |
| created_at | timestamptz | Tidak | Log bersifat **append-only** (tidak ada hak ubah dan hapus bagi klien) |

## 5. Relasi dan Aturan Hapus

| Relasi | Kardinalitas | Aturan hapus | Alasan |
|---|---|---|---|
| auth.users ke profiles | 1 ke 1 | Cascade | Profil ikut terhapus bila akun Auth dihapus (jarang, pengguna dinonaktifkan saja) |
| categories ke assets | 1 ke banyak | Restrict | Kategori yang dipakai tidak boleh dihapus (nonaktifkan saja) |
| locations ke assets | 1 ke banyak | Restrict | Sama |
| locations ke asset_transfers (lokasi asal) | 1 ke banyak (opsional) | Restrict | Menjaga referensi lokasi asal pada riwayat perpindahan |
| locations ke asset_transfers (lokasi tujuan) | 1 ke banyak (opsional) | Restrict | Menjaga referensi lokasi tujuan pada riwayat perpindahan |
| vendors ke assets | 1 ke banyak (opsional) | Restrict | Vendor yang dipakai tidak boleh dihapus (nonaktifkan saja) |
| assets ke loans | 1 ke banyak | Restrict | Riwayat peminjaman harus tetap ada. Karena aset memakai soft delete, hapus fisik hampir tidak terjadi |
| assets ke maintenances | 1 ke banyak | Restrict | Sama |
| assets ke asset_transfers | 1 ke banyak | Restrict | Riwayat perpindahan harus tetap ada. Aset memakai soft delete |
| assets ke licenses | 1 ke banyak (opsional) | Set null | Lisensi tetap tercatat walau perangkatnya dihapus |
| profiles ke loans, maintenances, asset_transfers (pencatat) | 1 ke banyak | Set null | Riwayat tetap ada walau profil terhapus |
| profiles ke notifications | 1 ke banyak | Cascade | |
| profiles ke audit_logs | 1 ke banyak | Set null | Log tetap ada walau profil terhapus |

## 6. Index

| Tabel | Index | Tujuan |
|---|---|---|
| assets | `kode_aset` (unik) | Pencarian cepat dan keunikan |
| assets | `status`, `kondisi` | Filter dan dashboard |
| assets | `category_id`, `location_id` | Filter dan join (Postgres tidak membuat index FK otomatis) |
| assets | `garansi_sampai` | Daftar garansi akan habis |
| assets | `deleted_at` | Menyaring aset aktif |
| assets | `serial_number` | Pencarian by nomor seri |
| licenses | `tgl_kedaluwarsa`, `asset_id` | Daftar lisensi akan kedaluwarsa |
| loans | `(status, tgl_rencana_kembali)` | Deteksi overdue oleh job |
| loans | `asset_id` | Riwayat per aset |
| loans | `asset_id` unik parsial untuk `status in ('BERJALAN','TERLAMBAT')` | Satu peminjaman aktif per aset |
| maintenances | `(status, jadwal_berikutnya)` | Daftar servis terlewat |
| maintenances | `asset_id` | Riwayat per aset |
| asset_transfers | `asset_id` | Riwayat per aset |
| notifications | `(user_id, dibaca)` | Hitung notifikasi belum dibaca |
| notifications | `dedup_key` (unik) | Cegah notifikasi ganda |
| audit_logs | `user_id`, `created_at`, `tabel` | Filter log (FR-37) |
| profiles | `email` (unik) | Pencarian dan keunikan |

## 7. Skrip SQL Skema

Simpan skema sebagai migrasi awal (`supabase migration new init_schema`). Fungsi pembantu dasar (`today_wib`, `set_updated_at`) dibuat sebelum objek yang menggunakannya, sesuai urutan pada bagian 11.

**Baseline security (PC-007):** sejak T1.1, aktifkan RLS pada seluruh tabel SIAT dan cabut hak akses klien pada objek database SIAT yang relevan, termasuk tabel, sequence, dan hak eksekusi fungsi. Pastikan tidak ada akses klien yang diwariskan melalui `PUBLIC`. Terapkan ketentuan keamanan awal pada bagian 9.7 dalam migrasi pembuatan objek, sebelum akses klien diberikan.

Fungsi dan trigger berikutnya, konfigurasi keamanan final (GRANT dan kebijakan RLS), serta jadwal ada di bagian 9 dan disimpan sebagai migrasi berikutnya, dalam urutan yang sama dengan `TASKS.md` Fase 1.

```sql
-- ---------- ENUM ----------
create type public.app_role as enum ('ADMIN', 'STAF_TI');
create type public.asset_status as enum ('TERSEDIA', 'DIPINJAM', 'DALAM_PERBAIKAN', 'RUSAK', 'DIHAPUS');
create type public.asset_condition as enum ('BAIK', 'CUKUP', 'RUSAK_RINGAN', 'RUSAK_BERAT');
create type public.loan_status as enum ('BERJALAN', 'TERLAMBAT', 'DIKEMBALIKAN');
create type public.maintenance_type as enum ('KOREKTIF', 'PREVENTIF');
create type public.maintenance_status as enum ('DIJADWALKAN', 'DILAPORKAN', 'PROSES', 'SELESAI', 'DIBATALKAN');
create type public.maintenance_result as enum ('BERHASIL', 'GAGAL');

-- ---------- PROFIL PENGGUNA ----------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nama       varchar(100) not null,
  email      varchar(150) not null unique,
  role       public.app_role not null default 'STAF_TI',
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- DATA MASTER ----------
create table public.categories (
  id                  integer generated always as identity primary key,
  nama_kategori       varchar(100) not null unique,
  umur_ekonomis_tahun integer not null default 4 check (umur_ekonomis_tahun between 1 and 30),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.locations (
  id          integer generated always as identity primary key,
  nama_lokasi varchar(100) not null,
  departemen  varchar(100),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.vendors (
  id         integer generated always as identity primary key,
  nama       varchar(150) not null,
  kontak     varchar(100),
  alamat     text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- ASET ----------
create table public.assets (
  id             integer generated always as identity primary key,
  kode_aset      varchar(30) not null unique,
  nama           varchar(150) not null,
  category_id    integer not null references public.categories (id) on delete restrict,
  location_id    integer not null references public.locations (id) on delete restrict,
  vendor_id      integer references public.vendors (id) on delete restrict,
  pj_nama        varchar(100),
  merek          varchar(100),
  model          varchar(100),
  serial_number  varchar(100),
  tgl_beli       date not null,
  harga          numeric(15,2) not null default 0 check (harga >= 0),
  garansi_sampai date,
  kondisi        public.asset_condition not null default 'BAIK',
  status         public.asset_status not null default 'TERSEDIA',
  spesifikasi    text,
  foto           varchar(255),
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint assets_garansi_check check (garansi_sampai is null or garansi_sampai >= tgl_beli)
);

create index assets_status_idx on public.assets (status);
create index assets_kondisi_idx on public.assets (kondisi);
create index assets_category_idx on public.assets (category_id);
create index assets_location_idx on public.assets (location_id);
create index assets_garansi_idx on public.assets (garansi_sampai);
create index assets_deleted_at_idx on public.assets (deleted_at);
create index assets_serial_idx on public.assets (serial_number);

create table public.asset_counters (
  tahun    integer primary key,
  terakhir integer not null default 0
);

create table public.licenses (
  id              integer generated always as identity primary key,
  asset_id        integer references public.assets (id) on delete set null,
  nama_software   varchar(150) not null,
  jenis           varchar(50),
  jumlah_seat     integer not null default 1 check (jumlah_seat >= 1),
  seat_terpakai   integer not null default 0 check (seat_terpakai >= 0),
  tgl_kedaluwarsa date,
  keterangan      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint licenses_seat_check check (seat_terpakai <= jumlah_seat)
);

create index licenses_kedaluwarsa_idx on public.licenses (tgl_kedaluwarsa);
create index licenses_asset_idx on public.licenses (asset_id);

-- ---------- TRANSAKSI ----------
create table public.loans (
  id                  integer generated always as identity primary key,
  asset_id            integer not null references public.assets (id) on delete restrict,
  peminjam_nama       varchar(100) not null,
  peminjam_unit       varchar(100),
  peminjam_kontak     varchar(100),
  tgl_pinjam          date not null default public.today_wib(),
  tgl_rencana_kembali date not null,
  tgl_kembali         date,
  status              public.loan_status not null default 'BERJALAN',
  keperluan           text,
  catatan             text,
  kondisi_kembali     public.asset_condition,
  created_by          uuid references public.profiles (id) on delete set null,
  returned_by         uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint loans_rencana_check check (tgl_rencana_kembali >= tgl_pinjam),
  constraint loans_kembali_check check (tgl_kembali is null or tgl_kembali >= tgl_pinjam)
);

create index loans_status_rencana_idx on public.loans (status, tgl_rencana_kembali);
create index loans_asset_idx on public.loans (asset_id);
create unique index loans_asset_aktif_uk on public.loans (asset_id)
  where status in ('BERJALAN', 'TERLAMBAT');

create table public.maintenances (
  id                integer generated always as identity primary key,
  asset_id          integer not null references public.assets (id) on delete restrict,
  reported_by       uuid references public.profiles (id) on delete set null,
  pelapor_nama      varchar(100),
  jenis             public.maintenance_type not null,
  deskripsi         text not null,
  tindakan          text,
  teknisi           varchar(100),
  biaya             numeric(15,2) not null default 0 check (biaya >= 0),
  tgl_mulai         date,
  tgl_selesai       date,
  jadwal_berikutnya date,
  hasil             public.maintenance_result,
  status            public.maintenance_status not null default 'DILAPORKAN',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint maintenances_selesai_check check (tgl_selesai is null or tgl_mulai is null or tgl_selesai >= tgl_mulai)
);

create index maintenances_status_jadwal_idx on public.maintenances (status, jadwal_berikutnya);
create index maintenances_asset_idx on public.maintenances (asset_id);

create table public.asset_transfers (
  id               integer generated always as identity primary key,
  asset_id         integer not null references public.assets (id) on delete restrict,
  from_location_id integer references public.locations (id) on delete restrict,
  to_location_id   integer references public.locations (id) on delete restrict,
  from_pj_nama     varchar(100),
  to_pj_nama       varchar(100),
  moved_by         uuid references public.profiles (id) on delete set null,
  alasan           varchar(255),
  created_at       timestamptz not null default now()
);

create index asset_transfers_asset_idx on public.asset_transfers (asset_id);

-- ---------- NOTIFIKASI DAN AUDIT ----------
create table public.notifications (
  id         integer generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  tipe       varchar(50) not null,
  pesan      varchar(255) not null,
  ref_type   varchar(30),
  ref_id     integer,
  dedup_key  varchar(150) unique,
  dibaca     boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_dibaca_idx on public.notifications (user_id, dibaca);

create table public.audit_logs (
  id         integer generated always as identity primary key,
  user_id    uuid references public.profiles (id) on delete set null,
  aksi       varchar(50) not null,
  tabel      varchar(50) not null,
  record_id  text,
  detail     jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_user_idx on public.audit_logs (user_id);
create index audit_logs_tabel_idx on public.audit_logs (tabel);
create index audit_logs_created_idx on public.audit_logs (created_at);
```

**Catatan:** tabel `loans` memakai `public.today_wib()` pada nilai default, jadi fungsi pembantu di bagian 9.1 harus dibuat **sebelum** tabel `loans` (atur urutan di berkas migrasi, atau taruh fungsi pembantu di migrasi paling awal).

## 8. Aturan Bisnis yang Dijaga Database

| Aturan | Dijaga oleh |
|---|---|
| Kode aset unik dan otomatis | Trigger `assets_before_insert` + penghitung `asset_counters` + constraint unik `kode_aset` |
| Klien tidak bisa mengubah `status`, `kode_aset`, `location_id` (setelah dibuat), `pj_nama` (setelah dibuat), dan `deleted_at` | `GRANT` insert dan update per kolom (bagian 9.7) |
| Email pengguna unik | Constraint unik `profiles.email` dan `auth.users.email` |
| Master yang masih dipakai tidak bisa dihapus | `on delete restrict` (kode error `23503`). UI menawarkan nonaktif (`is_active`) |
| Aset hanya bisa memakai kategori dan lokasi aktif | Trigger `validate_asset` |
| Hanya aset `TERSEDIA` yang bisa dipinjam | Fungsi `create_loan` (cek status dengan `for update` di dalam transaksi) |
| Satu aset tidak bisa punya dua peminjaman aktif | Indeks unik parsial `loans_asset_aktif_uk` |
| Pengembalian hanya untuk peminjaman `BERJALAN` atau `TERLAMBAT` | Fungsi `return_loan`. `kondisi_kembali` `RUSAK_RINGAN` atau `RUSAK_BERAT` membuat aset `DALAM_PERBAIKAN` dan tiket `KOREKTIF` otomatis, selain itu aset `TERSEDIA` |
| Peminjaman lewat `tgl_rencana_kembali` berubah menjadi `TERLAMBAT` | Job harian `job_mark_overdue_loans` |
| Servis berkala dimulai dari status `DIJADWALKAN` | Fungsi `start_maintenance` (jenis `PREVENTIF`) |
| Pengguna nonaktif tidak bisa membaca atau menulis data | RLS memakai `is_active_staff()`, Edge Function menonaktifkan sesi (ban) |
| `pj_nama` aset diisi saat peminjaman dicatat dan dikosongkan saat dikembalikan | Fungsi `create_loan` dan `return_loan` |
| Pemeliharaan selesai dengan hasil `BERHASIL` membuat aset `TERSEDIA`, hasil `GAGAL` membuat aset `RUSAK` | Fungsi `complete_maintenance` |
| Hanya Admin yang bisa menghapus (soft delete) aset, dan hanya aset `TERSEDIA` atau `RUSAK`. Aset `DIPINJAM` tidak bisa dipindahkan atau diperbaiki sebelum dikembalikan | Fungsi `delete_asset`, `transfer_asset`, `start_maintenance` |
| `seat_terpakai` tidak melebihi `jumlah_seat` | Constraint `licenses_seat_check` |
| Perubahan status aset dan transaksinya konsisten | Satu fungsi RPC = satu transaksi |
| Notifikasi job tidak ganda | Unik `dedup_key` + `on conflict do nothing` |
| Audit log tidak diubah | Klien tidak punya hak insert, update, dan delete pada `audit_logs` |
| Password tidak tersimpan di tabel aplikasi | Password hanya ada di Supabase Auth |

**Pola `dedup_key` untuk notifikasi job** (fungsi `notify_staff` menambahkan `:{user_id}` di belakang kunci dasar, jadi tiap penerima punya kunci sendiri):

| Notifikasi | Kunci dasar |
|---|---|
| Garansi akan habis | `WARRANTY:{asset_id}:{garansi_sampai}` |
| Lisensi akan kedaluwarsa | `LICENSE:{license_id}:{tgl_kedaluwarsa}` |
| Jadwal servis | `MAINT_DUE:{maintenance_id}:{jadwal_berikutnya}` |
| Peminjaman terlambat | `LOAN_OVERDUE:{loan_id}` |
| Mendekati akhir masa pakai | `END_OF_LIFE:{asset_id}` |

**Kode aset otomatis:** format `AST-{tahun}-{urutan 4 digit}`. Tahun adalah tahun saat aset didaftarkan (zona WIB). Urutan diambil dari `asset_counters` dengan `insert ... on conflict do update ... returning`, yang mengunci barisnya sehingga dua aset yang dibuat bersamaan tidak mendapat nomor yang sama. Jika pembuatan aset dibatalkan, penghitung ikut dibatalkan (satu transaksi).

## 9. Fungsi, Trigger, Keamanan, dan Jadwal

Semua fungsi memakai aturan yang sama:

- `security definer` dan `set search_path = ''` (semua nama objek ditulis lengkap, misal `public.assets`).
- Pemeriksaan hak akses di baris pertama: `public.is_active_staff()` atau `public.is_admin()`.
- Kesalahan dengan `raise exception '<pesan bahasa Indonesia>' using errcode = 'PT###'`. Kode `PT400`, `PT403`, `PT404`, `PT409` dipetakan PostgREST menjadi status HTTP yang sama (lihat `API.md` bagian 1.4).
- Baris yang akan diubah dikunci dengan `select ... for update`.
- **Baseline security (PC-007):** setiap fungsi baru harus langsung dibatasi hak eksekusinya dalam migrasi yang sama dengan pembuatan fungsi: `revoke execute on function ... from public, anon, authenticated;`. Jangan mengandalkan default privileges saja.
- Pada T1.1 sampai T1.4, jangan memberikan hak eksekusi fungsi kepada klien sebelum konfigurasi keamanan final pada T1.5.
- Berikan `grant execute ... to authenticated;` hanya untuk fungsi yang diizinkan sesuai bagian 9.7. Untuk fungsi yang dibuat setelah T1.5, terapkan `revoke` dan `grant` yang sesuai dalam migrasi pembuatan fungsi.
- Fungsi internal dan fungsi trigger tidak diberikan hak eksekusi langsung kepada klien. Verifikasi hak eksekusi efektif agar tidak ada akses yang tidak diizinkan melalui `PUBLIC` atau role lain.

### 9.1 Fungsi Pembantu

```sql
-- "Hari ini" menurut WIB
create or replace function public.today_wib() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- Pengguna aktif (Admin atau Staf TI)
create or replace function public.is_active_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and is_active and role = 'ADMIN')
$$;

-- Internal: tulis audit log (tidak dapat dipanggil dari klien)
create or replace function public.write_audit(p_aksi text, p_tabel text, p_record_id text, p_detail jsonb default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (user_id, aksi, tabel, record_id, detail)
  values ((select auth.uid()), p_aksi, p_tabel, p_record_id, p_detail)
$$;

-- Internal: kirim notifikasi ke semua pengguna aktif. Mengembalikan jumlah baris baru.
create or replace function public.notify_staff(
  p_tipe text, p_pesan text, p_ref_type text, p_ref_id integer, p_dedup text default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  insert into public.notifications (user_id, tipe, pesan, ref_type, ref_id, dedup_key)
  select p.id, p_tipe, p_pesan, p_ref_type, p_ref_id,
         case when p_dedup is null then null else p_dedup || ':' || p.id end
  from public.profiles p
  where p.is_active
  on conflict (dedup_key) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
```

Pasang trigger `set_updated_at` (`before update`) pada `profiles`, `categories`, `locations`, `vendors`, `assets`, `licenses`, `loans`, `maintenances`.

### 9.2 Trigger Aset dan Audit

```sql
-- Kode aset otomatis
create or replace function public.assets_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tahun integer := extract(year from (now() at time zone 'Asia/Jakarta'))::integer;
  v_urut  integer;
begin
  insert into public.asset_counters as c (tahun, terakhir) values (v_tahun, 1)
  on conflict (tahun) do update set terakhir = c.terakhir + 1
  returning c.terakhir into v_urut;
  new.kode_aset := 'AST-' || v_tahun || '-' || lpad(v_urut::text, 4, '0');
  return new;
end $$;

create trigger assets_before_insert before insert on public.assets
  for each row execute function public.assets_before_insert();

-- Validasi aset (tanggal beli, kategori dan lokasi aktif)
create or replace function public.validate_asset() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or new.tgl_beli is distinct from old.tgl_beli)
     and new.tgl_beli > public.today_wib() then
    raise exception 'Tanggal beli tidak boleh di masa depan' using errcode = 'PT400';
  end if;
  if (tg_op = 'INSERT' or new.category_id is distinct from old.category_id)
     and not exists (select 1 from public.categories where id = new.category_id and is_active) then
    raise exception 'Kategori tidak aktif atau tidak ditemukan' using errcode = 'PT409';
  end if;
  if (tg_op = 'INSERT' or new.location_id is distinct from old.location_id)
     and not exists (select 1 from public.locations where id = new.location_id and is_active) then
    raise exception 'Lokasi tidak aktif atau tidak ditemukan' using errcode = 'PT409';
  end if;
  return new;
end $$;

create trigger assets_validate before insert or update on public.assets
  for each row execute function public.validate_asset();

-- Audit untuk tabel yang ditulis langsung oleh klien
-- Argumen trigger: nama entitas (ASSET, MASTER, LICENSE)
create or replace function public.audit_row_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_entitas text := tg_argv[0];
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    perform public.write_audit('CREATE_' || v_entitas, tg_table_name, new.id::text, jsonb_build_object('sesudah', v_new));
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old); v_new := to_jsonb(new);
    -- Perubahan status, lokasi, penanggung jawab, dan penghapusan aset hanya terjadi lewat RPC,
    -- yang menulis audit sendiri dengan nama aksi yang lebih jelas.
    if tg_table_name = 'assets' and (
         v_new -> 'status' is distinct from v_old -> 'status'
      or v_new -> 'location_id' is distinct from v_old -> 'location_id'
      or v_new -> 'pj_nama' is distinct from v_old -> 'pj_nama'
      or v_new -> 'deleted_at' is distinct from v_old -> 'deleted_at') then
      return null;
    end if;
    perform public.write_audit('UPDATE_' || v_entitas, tg_table_name, new.id::text,
                               jsonb_build_object('sebelum', v_old, 'sesudah', v_new));
  elsif tg_op = 'DELETE' then
    perform public.write_audit('DELETE_' || v_entitas, tg_table_name, old.id::text, jsonb_build_object('sebelum', to_jsonb(old)));
  end if;
  return null;
end $$;

create trigger audit_assets after insert or update on public.assets
  for each row execute function public.audit_row_change('ASSET');
create trigger audit_categories after insert or update or delete on public.categories
  for each row execute function public.audit_row_change('MASTER');
create trigger audit_locations after insert or update or delete on public.locations
  for each row execute function public.audit_row_change('MASTER');
create trigger audit_vendors after insert or update or delete on public.vendors
  for each row execute function public.audit_row_change('MASTER');
create trigger audit_licenses after insert or update or delete on public.licenses
  for each row execute function public.audit_row_change('LICENSE');
```

Aksi audit untuk akun pengguna (`CREATE_USER`, `UPDATE_USER`, `RESET_PASSWORD`) ditulis oleh Edge Function `admin-users` langsung ke `audit_logs` memakai `service_role`.

### 9.3 Contoh RPC: Catat Peminjaman

Fungsi ini adalah **pola acuan** untuk semua RPC transaksional.

```sql
create or replace function public.create_loan(
  p_asset_id            integer,
  p_peminjam_nama       text,
  p_tgl_rencana_kembali date,
  p_peminjam_unit       text default null,
  p_peminjam_kontak     text default null,
  p_tgl_pinjam          date default null,
  p_keperluan           text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_asset public.assets;
  v_loan  public.loans;
  v_tgl   date := coalesce(p_tgl_pinjam, public.today_wib());
begin
  if not public.is_active_staff() then
    raise exception 'Tidak punya akses' using errcode = 'PT403';
  end if;
  if coalesce(trim(p_peminjam_nama), '') = '' then
    raise exception 'Nama peminjam wajib diisi' using errcode = 'PT400';
  end if;
  if v_tgl > public.today_wib() then
    raise exception 'Tanggal pinjam tidak boleh di masa depan' using errcode = 'PT400';
  end if;
  if p_tgl_rencana_kembali is null or p_tgl_rencana_kembali < v_tgl then
    raise exception 'Tanggal rencana kembali harus pada atau setelah tanggal pinjam' using errcode = 'PT400';
  end if;

  select * into v_asset from public.assets where id = p_asset_id and deleted_at is null for update;
  if not found then
    raise exception 'Aset tidak ditemukan' using errcode = 'PT404';
  end if;
  if v_asset.status <> 'TERSEDIA' then
    raise exception 'Aset tidak tersedia' using errcode = 'PT409';
  end if;

  insert into public.loans (asset_id, peminjam_nama, peminjam_unit, peminjam_kontak,
                            tgl_pinjam, tgl_rencana_kembali, keperluan, created_by)
  values (p_asset_id, trim(p_peminjam_nama), nullif(trim(p_peminjam_unit), ''), nullif(trim(p_peminjam_kontak), ''),
          v_tgl, p_tgl_rencana_kembali, p_keperluan, (select auth.uid()))
  returning * into v_loan;

  update public.assets set status = 'DIPINJAM', pj_nama = v_loan.peminjam_nama where id = p_asset_id;

  perform public.write_audit('CREATE_LOAN', 'loans', v_loan.id::text,
    jsonb_build_object('asset_id', p_asset_id, 'peminjam_nama', v_loan.peminjam_nama,
                       'status_sebelum', 'TERSEDIA', 'status_sesudah', 'DIPINJAM'));

  return jsonb_build_object('loan', to_jsonb(v_loan),
                            'asset', jsonb_build_object('id', p_asset_id, 'status', 'DIPINJAM'));
end $$;

revoke execute on function public.create_loan(integer, text, date, text, text, date, text) from public, anon, authenticated;
grant  execute on function public.create_loan(integer, text, date, text, text, date, text) to authenticated;
```

### 9.4 RPC: Pengembalian

```sql
create or replace function public.return_loan(
  p_loan_id         integer,
  p_kondisi_kembali public.asset_condition,
  p_tgl_kembali     date default null,
  p_catatan         text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_loan  public.loans;
  v_tgl   date := coalesce(p_tgl_kembali, public.today_wib());
  v_tiket public.maintenances;
  v_rusak boolean := p_kondisi_kembali in ('RUSAK_RINGAN', 'RUSAK_BERAT');
  v_status public.asset_status;
begin
  if not public.is_active_staff() then
    raise exception 'Tidak punya akses' using errcode = 'PT403';
  end if;

  select * into v_loan from public.loans where id = p_loan_id for update;
  if not found then
    raise exception 'Peminjaman tidak ditemukan' using errcode = 'PT404';
  end if;
  if v_loan.status not in ('BERJALAN', 'TERLAMBAT') then
    raise exception 'Peminjaman sudah dikembalikan' using errcode = 'PT409';
  end if;
  if v_tgl < v_loan.tgl_pinjam or v_tgl > public.today_wib() then
    raise exception 'Tanggal kembali tidak valid' using errcode = 'PT400';
  end if;

  update public.loans
     set status = 'DIKEMBALIKAN', tgl_kembali = v_tgl, kondisi_kembali = p_kondisi_kembali,
         catatan = coalesce(p_catatan, catatan), returned_by = (select auth.uid())
   where id = p_loan_id
   returning * into v_loan;

  v_status := case when v_rusak then 'DALAM_PERBAIKAN' else 'TERSEDIA' end;
  update public.assets set status = v_status, kondisi = p_kondisi_kembali, pj_nama = null
   where id = v_loan.asset_id;

  if v_rusak then
    insert into public.maintenances (asset_id, reported_by, pelapor_nama, jenis, deskripsi, status)
    values (v_loan.asset_id, (select auth.uid()), v_loan.peminjam_nama, 'KOREKTIF',
            'Kerusakan saat pengembalian peminjaman #' || v_loan.id || coalesce('. ' || p_catatan, ''),
            'DILAPORKAN')
    returning * into v_tiket;
  end if;

  perform public.write_audit('RETURN_LOAN', 'loans', v_loan.id::text,
    jsonb_build_object('asset_id', v_loan.asset_id, 'kondisi_kembali', p_kondisi_kembali,
                       'status_aset_sesudah', v_status, 'tiket_id', v_tiket.id));

  return jsonb_build_object(
    'loan', to_jsonb(v_loan),
    'asset', jsonb_build_object('id', v_loan.asset_id, 'status', v_status, 'kondisi', p_kondisi_kembali),
    'maintenance', case when v_tiket.id is null then null else to_jsonb(v_tiket) end);
end $$;
```

(Jangan lupa `revoke` dan `grant execute` seperti pada `create_loan`.)

### 9.5 RPC Lainnya (Aturan)

Penulisan mengikuti pola `create_loan`. Tanda tangan, parameter, dan bentuk hasil ada di `API.md`.

| Fungsi | Akses | Aturan dan efek (semua dalam satu transaksi, dengan audit) |
|---|---|---|
| `delete_asset(p_asset_id)` | Admin | Hanya aset `TERSEDIA` atau `RUSAK`. Mengisi `deleted_at`, status `DIHAPUS`, `pj_nama` kosong. Aset `DIPINJAM` ditolak 409 `Aset sedang dipinjam dan tidak dapat dihapus`, `DALAM_PERBAIKAN` ditolak 409. Audit `DELETE_ASSET` |
| `transfer_asset(p_asset_id, p_to_location_id, p_ubah_pj, p_to_pj_nama, p_alasan)` | Staf TI, Admin | Minimal salah satu: lokasi baru atau `p_ubah_pj = true` (nilai `null` berarti tidak ada penanggung jawab). Ditolak 409 jika aset `DIPINJAM` atau `DIHAPUS`. Menulis satu baris `asset_transfers` (lokasi dan penanggung jawab asal dan tujuan) lalu memperbarui aset. Audit `TRANSFER_ASSET` |
| `create_maintenance(p_asset_id, p_jenis, p_deskripsi, p_pelapor_nama, p_jadwal_berikutnya)` | Staf TI, Admin | Aset bukan `DIHAPUS`. `KOREKTIF` mulai `DILAPORKAN`. `PREVENTIF` mulai `DIJADWALKAN` dan mewajibkan `p_jadwal_berikutnya` hari ini atau setelahnya. Status aset **tidak** berubah. Audit `CREATE_MAINTENANCE` |
| `start_maintenance(p_id, p_teknisi, p_tgl_mulai)` | Staf TI, Admin | Status harus `DILAPORKAN` atau `DIJADWALKAN`. Ditolak 409 jika aset `DIPINJAM` atau `DIHAPUS`. Pemeliharaan menjadi `PROSES`, aset `DALAM_PERBAIKAN`. Audit `START_MAINTENANCE` |
| `complete_maintenance(p_id, p_hasil, p_tindakan, p_biaya, p_teknisi, p_tgl_selesai, p_kondisi_aset, p_jadwal_berikutnya)` | Staf TI, Admin | Status harus `PROSES`. `p_tindakan` wajib. `BERHASIL`: aset `TERSEDIA`, kondisi default `BAIK`. `GAGAL`: aset `RUSAK`, kondisi default `RUSAK_BERAT`. `p_jadwal_berikutnya` hanya untuk jenis `PREVENTIF` dan membuat jadwal berkala baru berstatus `DIJADWALKAN`. Audit `COMPLETE_MAINTENANCE` |
| `cancel_maintenance(p_id)` | Staf TI, Admin | Hanya `DILAPORKAN` atau `DIJADWALKAN`. Jika aset `DALAM_PERBAIKAN` dan tidak ada tiket terbuka lain (`DILAPORKAN` atau `PROSES`) untuk aset itu, aset dikembalikan ke `TERSEDIA`. Audit `CANCEL_MAINTENANCE` |
| `import_assets(p_rows jsonb)` | Staf TI, Admin | Memvalidasi tiap baris (kategori, lokasi, vendor dicocokkan dengan nama tanpa peka huruf besar-kecil, tanggal, harga, kondisi). Baris valid disimpan dalam satu transaksi, baris tidak valid dilaporkan. Jika semua tidak valid, tidak ada yang disimpan. Audit `IMPORT_ASSET` |
| `monitoring_summary()`, `monitoring_warranty_expiring(...)`, `monitoring_license_expiring(...)`, `monitoring_maintenance_overdue(...)`, `monitoring_end_of_life(...)`, `monitoring_trends(...)` | Staf TI, Admin | Hanya membaca (bagian 9.6) |
| `report_assets(...)`, `report_loans(...)`, `report_maintenances(...)`, `report_licenses(...)` | Staf TI, Admin | Hanya membaca, mengembalikan ringkasan dan baris untuk pratinjau dan ekspor (`API.md` bagian 11) |
| `run_jobs(p_job)` | Admin | Menjalankan job secara manual (bagian 9.8) |

### 9.6 Query Pemantauan (Isi Fungsi `monitoring_*`)

```sql
-- Jumlah aset per status (FR-25)
select status, count(*) from public.assets where deleted_at is null group by status;

-- Garansi habis dalam N hari (FR-26)
select a.id, a.kode_aset, a.nama, a.garansi_sampai,
       a.garansi_sampai - public.today_wib() as sisa_hari
from public.assets a
where a.deleted_at is null
  and a.garansi_sampai between public.today_wib() and public.today_wib() + p_days
order by a.garansi_sampai;

-- Lisensi kedaluwarsa dalam N hari (FR-27)
select l.id, l.nama_software, l.tgl_kedaluwarsa, l.jumlah_seat, l.seat_terpakai,
       l.jumlah_seat - l.seat_terpakai as seat_tersisa,
       l.tgl_kedaluwarsa - public.today_wib() as sisa_hari
from public.licenses l
where l.tgl_kedaluwarsa between public.today_wib() and public.today_wib() + p_days
order by l.tgl_kedaluwarsa;

-- Servis terlewat (FR-28)
select m.id, m.asset_id, m.jadwal_berikutnya, public.today_wib() - m.jadwal_berikutnya as hari_terlambat
from public.maintenances m
where m.status = 'DIJADWALKAN' and m.jadwal_berikutnya < public.today_wib()
order by m.jadwal_berikutnya;

-- Mendekati akhir masa pakai (FR-29): umur dibagi umur ekonomis kategori
select a.id, a.kode_aset, a.nama, a.tgl_beli, c.umur_ekonomis_tahun,
       round(((public.today_wib() - a.tgl_beli) / 365.25)::numeric, 1) as umur_tahun,
       round((public.today_wib() - a.tgl_beli) / 365.25 / c.umur_ekonomis_tahun * 100)::integer as persen_umur_ekonomis
from public.assets a
join public.categories c on c.id = a.category_id
where a.deleted_at is null
  and (public.today_wib() - a.tgl_beli) / 365.25 >= p_threshold * c.umur_ekonomis_tahun
order by persen_umur_ekonomis desc;

-- Tren pengadaan per bulan (FR-30). Bulan tanpa data diisi 0 lewat generate_series
with bulan as (
  select to_char(d, 'YYYY-MM') as b
  from generate_series(date_trunc('month', public.today_wib()) - make_interval(months => p_months - 1),
                       date_trunc('month', public.today_wib()), interval '1 month') d
)
select b.b as bulan, coalesce(x.jumlah, 0) as jumlah, coalesce(x.total, 0) as total_harga
from bulan b
left join (select to_char(tgl_beli, 'YYYY-MM') as bln, count(*) as jumlah, sum(harga) as total
           from public.assets where deleted_at is null group by 1) x on x.bln = b.b
order by b.b;

-- Biaya pemeliharaan per bulan (FR-30)
select to_char(tgl_selesai, 'YYYY-MM') as bulan, sum(biaya) as total_biaya
from public.maintenances
where status = 'SELESAI' and tgl_selesai is not null
group by 1 order by 1;
```

Fungsi RPC membungkus query ini dengan pemeriksaan `is_active_staff()` dan mengembalikan `jsonb`. Hasil `count` dan `sum` (tipe `bigint` dan `numeric`) sudah berupa angka di JSON, tidak perlu konversi tambahan di klien.

### 9.7 Keamanan: GRANT dan RLS

Prinsip: **tolak semua, lalu izinkan seperlunya**. Terapkan baseline security sejak objek database SIAT dibuat, kemudian berikan hak akses secara eksplisit sesuai kebutuhan.

#### 9.7.1 Baseline Security (T1.1)

**PC-007 — Secure-by-Default Database Initialization.** Baseline security merupakan bagian dari migrasi pembuatan skema, bukan konfigurasi yang ditunda sampai T1.5.

Aktifkan RLS pada seluruh 12 tabel SIAT dan cabut hak akses `PUBLIC`, `anon`, dan `authenticated` terhadap tabel, sequence, dan fungsi yang relevan dalam migrasi yang sama dengan pembuatan objek.

```sql
-- ---------- BASELINE SECURITY (T1.1) ----------

-- Aktifkan RLS pada seluruh tabel SIAT
alter table public.profiles        enable row level security;
alter table public.categories      enable row level security;
alter table public.locations       enable row level security;
alter table public.vendors         enable row level security;
alter table public.assets          enable row level security;
alter table public.asset_counters  enable row level security;
alter table public.licenses        enable row level security;
alter table public.loans           enable row level security;
alter table public.maintenances    enable row level security;
alter table public.asset_transfers enable row level security;
alter table public.notifications   enable row level security;
alter table public.audit_logs      enable row level security;

-- Cabut hak akses klien pada tabel SIAT
revoke all on table
  public.profiles,
  public.categories,
  public.locations,
  public.vendors,
  public.assets,
  public.asset_counters,
  public.licenses,
  public.loans,
  public.maintenances,
  public.asset_transfers,
  public.notifications,
  public.audit_logs
from public, anon, authenticated;

-- Cabut hak akses klien pada identity sequences SIAT
revoke all on sequence
  public.categories_id_seq,
  public.locations_id_seq,
  public.vendors_id_seq,
  public.assets_id_seq,
  public.licenses_id_seq,
  public.loans_id_seq,
  public.maintenances_id_seq,
  public.asset_transfers_id_seq,
  public.notifications_id_seq,
  public.audit_logs_id_seq
from public, anon, authenticated;

-- Cabut hak eksekusi fungsi pembantu dasar
revoke execute on function public.today_wib() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
```

**Ketentuan baseline security:**

- Terapkan RLS dan pencabutan hak akses dalam migrasi yang sama dengan pembuatan objek.
- Jangan memberikan client grants atau kebijakan RLS yang membuka akses sebelum T1.5.
- Gunakan explicit revoke pada objek SIAT; jangan mengandalkan default privileges saja.
- Jangan mengubah default privileges global atau hak akses objek internal Supabase yang tidak terkait SIAT.
- Verifikasi nama identity sequence aktual dan hak akses efektif, termasuk akses yang diwariskan melalui `PUBLIC` atau role lain.
- Pertahankan baseline security pada T1.2 sampai T1.4. Setiap fungsi baru mengikuti ketentuan hak eksekusi pada bagian 9.
- Hak akses administratif yang diperlukan untuk migrasi dan operasi internal tetap dipertahankan.

#### 9.7.2 Final Access Configuration (T1.5)

Pada T1.5, verifikasi bahwa baseline security pada bagian 9.7.1 tetap berlaku. Seluruh tabel SIAT harus tetap menggunakan RLS dan tidak boleh memiliki hak akses klien yang tidak diizinkan.

Berikan hak akses secara eksplisit kepada `authenticated` melalui GRANT tabel, GRANT per kolom, kebijakan RLS, dan hak eksekusi fungsi sesuai aturan bisnis SIAT. Role `anon` dan `PUBLIC` tetap tidak diberikan akses pada objek SIAT yang dilindungi.

```sql
-- Hak tabel dan kolom untuk pengguna login
grant select on public.profiles to authenticated;
grant update (nama) on public.profiles to authenticated;

grant select, insert, update, delete on public.categories, public.locations, public.vendors, public.licenses to authenticated;

grant select on public.assets to authenticated;
grant insert (nama, category_id, location_id, vendor_id, pj_nama, merek, model, serial_number,
              tgl_beli, harga, garansi_sampai, kondisi, spesifikasi) on public.assets to authenticated;
grant update (nama, category_id, vendor_id, merek, model, serial_number,
              tgl_beli, harga, garansi_sampai, kondisi, spesifikasi, foto) on public.assets to authenticated;
-- status, kode_aset, location_id (update), pj_nama (update), deleted_at: tidak di-grant, hanya lewat RPC

grant select on public.loans, public.maintenances, public.asset_transfers to authenticated;
grant select on public.notifications to authenticated;
grant update (dibaca) on public.notifications to authenticated;
grant select on public.audit_logs to authenticated;
-- asset_counters: tanpa grant sama sekali

-- Fungsi yang diizinkan untuk authenticated pada T1.5
grant execute on function public.today_wib(), public.is_active_staff(), public.is_admin() to authenticated;
-- RPC yang dibuat setelah T1.5: terapkan revoke dan grant eksplisit pada migrasi pembuatan fungsi sesuai bagian 9.
-- Fungsi internal dan fungsi trigger tetap tanpa hak eksekusi langsung untuk klien.

-- ---------- KEBIJAKAN RLS ----------
-- profiles: pengguna membaca profil sendiri (agar bisa mendeteksi akun nonaktif), Admin membaca semua
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Data master dan lisensi: seluruh Admin dan Staf TI aktif (ulangi untuk locations, vendors, licenses)
create policy categories_all on public.categories for all to authenticated
  using ((select public.is_active_staff())) with check ((select public.is_active_staff()));

-- assets: baca semua baris (termasuk yang soft delete, agar riwayat tetap terbaca),
-- tulis hanya pada aset yang belum dihapus. Frontend selalu menambahkan filter deleted_at is null pada daftar.
create policy assets_select on public.assets for select to authenticated
  using ((select public.is_active_staff()));
create policy assets_insert on public.assets for insert to authenticated
  with check ((select public.is_active_staff()));
create policy assets_update on public.assets for update to authenticated
  using ((select public.is_active_staff()) and deleted_at is null)
  with check ((select public.is_active_staff()));

-- loans, maintenances, asset_transfers: baca saja (tulis lewat RPC)
create policy loans_select on public.loans for select to authenticated
  using ((select public.is_active_staff()));
-- (ulangi untuk maintenances dan asset_transfers)

-- notifications: hanya milik sendiri
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- audit_logs: hanya Admin
create policy audit_logs_select on public.audit_logs for select to authenticated
  using ((select public.is_admin()));
```

#### 9.7.3 Security Rules and Verification

**Catatan keamanan:**

- Tabel tanpa kebijakan dan tanpa GRANT (misal `asset_counters`) tidak bisa diakses oleh `anon` dan `authenticated`.
- Pengguna tanpa login (`anon`) tidak punya hak apa pun pada tabel dan RPC SIAT.
- `is_active_staff()` dan `is_admin()` dibungkus `(select ...)` agar dievaluasi sekali per query, bukan per baris.
- Setiap tabel baru **wajib** mengaktifkan RLS dan mencabut hak akses klien dalam migrasi pembuatannya. GRANT eksplisit (per kolom bila perlu) dan kebijakan RLS diterapkan sesuai tahap konfigurasi akses yang diizinkan.
- Fungsi internal dan fungsi trigger tidak diberikan hak eksekusi langsung kepada klien.
- Hak akses efektif harus sesuai aturan bisnis, termasuk hak yang diwariskan melalui `PUBLIC` atau keanggotaan role lain.

**Verifikasi baseline security (T1.1 sampai T1.4):**

- Pastikan RLS aktif pada seluruh 12 tabel SIAT melalui katalog sistem PostgreSQL (`pg_class` dan `pg_namespace`).
- Pastikan `anon` dan `authenticated` tidak memiliki hak akses efektif pada tabel dan kolom SIAT menggunakan `has_table_privilege()` dan `has_column_privilege()`.
- Pastikan `anon` dan `authenticated` tidak memiliki hak akses efektif pada identity sequence SIAT menggunakan `has_sequence_privilege()`.
- Pastikan `anon` dan `authenticated` tidak memiliki hak eksekusi efektif pada fungsi SIAT yang telah dibuat menggunakan `has_function_privilege()`.
- Periksa ACL objek dan keanggotaan role untuk memastikan tidak ada akses yang tidak diizinkan melalui `PUBLIC` atau role lain.
- Pastikan belum ada kebijakan RLS yang membuka akses klien melalui `pg_policies`.
- Ulangi verifikasi baseline security setelah penambahan fungsi dan trigger pada T1.2 sampai T1.4.

**Verifikasi final access configuration (T1.5):**

- Pastikan RLS tetap aktif pada seluruh tabel SIAT.
- Pastikan `anon` tetap tidak memiliki hak akses efektif pada tabel, kolom, sequence, dan fungsi SIAT.
- Pastikan `authenticated` hanya memiliki hak akses tabel, kolom, dan fungsi yang diizinkan pada bagian 9.7.2.
- Pastikan identity sequence dan fungsi internal tetap tidak dapat diakses langsung oleh klien.
- Pastikan kebijakan RLS sesuai aturan bisnis dan pembagian peran `ADMIN` serta `STAF_TI`.
- Verifikasi penolakan perubahan langsung pada kolom aset yang dilindungi dan pembatasan akses audit log serta profil pengguna.
- Lakukan pengujian perilaku akses sesuai kriteria penerimaan T1.5. Pengujian regresi keamanan dengan pgTAP dilakukan pada T1.8.

### 9.8 Storage dan Jadwal (pg_cron)

**Bucket foto aset:**

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('asset-photos', 'asset-photos', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy asset_photos_read on storage.objects for select using (bucket_id = 'asset-photos');
create policy asset_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'asset-photos' and (select public.is_active_staff()));
create policy asset_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'asset-photos' and (select public.is_active_staff()));
create policy asset_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'asset-photos' and (select public.is_active_staff()));
```

Bucket dibuat **publik untuk dibaca** (foto aset tidak sensitif, nama berkas diacak). Jika ingin privat, ubah `public` menjadi `false`, hapus kebijakan `asset_photos_read` untuk `anon`, dan tampilkan foto lewat `createSignedUrl`. Batas 2 MB dan tipe JPG atau PNG juga divalidasi di klien.

**Job terjadwal:** setiap job adalah fungsi `public.job_*()` (`security definer`, **tidak** di-grant ke klien) yang mengembalikan `jsonb` berisi `job`, `diproses`, dan `notifikasi_baru`. Pola:

```sql
create or replace function public.job_check_warranty_expiry() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_proses integer := 0; v_baru integer := 0;
begin
  for r in
    select id, nama, garansi_sampai, garansi_sampai - public.today_wib() as sisa
    from public.assets
    where deleted_at is null
      and garansi_sampai between public.today_wib() and public.today_wib() + 30
  loop
    v_proses := v_proses + 1;
    v_baru := v_baru + public.notify_staff(
      'WARRANTY_EXPIRING',
      format('Garansi %s habis dalam %s hari', r.nama, r.sisa),
      'asset', r.id, 'WARRANTY:' || r.id || ':' || r.garansi_sampai);
  end loop;
  return jsonb_build_object('job', 'checkWarrantyExpiry', 'diproses', v_proses, 'notifikasi_baru', v_baru);
end $$;
```

| Fungsi | Nama job (untuk `run_jobs`) | Jadwal WIB | Cron (UTC) | Fungsi | FR |
|---|---|---|---|---|---|
| `job_mark_overdue_loans` | `markOverdueLoans` | Harian 00.10 | `10 17 * * *` | Ubah `BERJALAN` yang lewat `tgl_rencana_kembali` menjadi `TERLAMBAT`, kirim `LOAN_OVERDUE` | FR-19, FR-31 |
| `job_check_warranty_expiry` | `checkWarrantyExpiry` | Harian 07.00 | `0 0 * * *` | Notifikasi garansi habis dalam 30 hari | FR-26, FR-31 |
| `job_check_license_expiry` | `checkLicenseExpiry` | Harian 07.05 | `5 0 * * *` | Notifikasi lisensi kedaluwarsa dalam 30 hari | FR-27, FR-31 |
| `job_check_maintenance_schedule` | `checkMaintenanceSchedule` | Harian 07.10 | `10 0 * * *` | Notifikasi servis `DIJADWALKAN` yang jatuh tempo atau terlewat | FR-23, FR-28, FR-31 |
| `job_check_end_of_life` | `checkEndOfLife` | Senin 07.15 | `15 0 * * 1` | Notifikasi aset yang mencapai 90% umur ekonomis | FR-29 |

`pg_cron` berjalan dalam UTC, jadi jam WIB dikurangi 7 jam. Pendaftaran jadwal:

```sql
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('siat-mark-overdue-loans',        '10 17 * * *', $$select public.job_mark_overdue_loans()$$);
select cron.schedule('siat-check-warranty-expiry',     '0 0 * * *',   $$select public.job_check_warranty_expiry()$$);
select cron.schedule('siat-check-license-expiry',      '5 0 * * *',   $$select public.job_check_license_expiry()$$);
select cron.schedule('siat-check-maintenance-schedule','10 0 * * *',  $$select public.job_check_maintenance_schedule()$$);
select cron.schedule('siat-check-end-of-life',         '15 0 * * 1',  $$select public.job_check_end_of_life()$$);
```

`run_jobs(p_job text default 'all')` (hanya Admin) memanggil job yang dipilih dan mengembalikan `{ "hasil": [ { "job", "diproses", "notifikasi_baru" } ] }`. Karena `dedup_key` unik, menjalankannya berulang menghasilkan `notifikasi_baru = 0` pada eksekusi berikutnya. Nama job tidak dikenal ditolak dengan `PT400 Nama job tidak dikenal`.

## 10. Data Awal (Seeder)

Seeder terdiri dari dua bagian:

1. `supabase/seed.sql` — data master, aset, lisensi, peminjaman, dan pemeliharaan. Dijalankan otomatis oleh `supabase db reset`. Memakai tanggal relatif (`current_date + n`) agar data demo tetap relevan.
2. `scripts/seed-users.js` — membuat akun demo lewat Admin API (`service_role`) dan menulis `profiles`. Dijalankan manual setelah `db reset`, karena akun Auth tidak bisa dibuat dengan aman lewat SQL biasa.

### 10.1 Data yang Disiapkan

| Tabel | Isi |
|---|---|
| auth.users dan profiles | 1 Admin dan 2 Staf TI (password awal sama untuk demo, `Password123!`) |
| categories | Laptop (4 th), PC Desktop (5), Server (5), Switch (5), Router (5), Printer (4), Monitor (5), Lisensi Software (3) |
| locations | Ruang Server, Lab Komputer 1, Lab Komputer 2, Ruang Dosen, Kantor Administrasi, Gudang TI |
| vendors | 3 sampai 4 vendor contoh |
| assets | 20 sampai 30 aset dengan variasi status, kondisi, garansi, dan tanggal beli (lihat 10.2) |
| licenses | 4 sampai 5 lisensi (sebagian hampir kedaluwarsa) |
| loans | Beberapa peminjaman berjalan, terlambat, dan dikembalikan |
| maintenances | Beberapa tiket dan jadwal berkala |

### 10.2 Variasi Data Aset agar Dashboard Terlihat Nyata

| Skenario | Jumlah | Tujuan uji |
|---|---|---|
| Status `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK` | Campuran | Grafik per status |
| Garansi habis dalam 30 hari | 3 sampai 4 | Daftar garansi akan habis |
| Garansi sudah lewat | 3 sampai 4 | Tampilan garansi expired |
| Tanggal beli lama (mendekati umur ekonomis) | 3 sampai 4 | Indikator akhir masa pakai |
| Tanggal beli tersebar dalam 12 bulan | Banyak | Grafik tren pengadaan |
| Peminjaman melewati `tgl_rencana_kembali` | 1 sampai 2 | Overdue dan notifikasi |
| Maintenance selesai dengan biaya beragam | 5 sampai 8 | Grafik biaya pemeliharaan |

**Aturan konsistensi seed:** aset berstatus `DIPINJAM` harus punya satu peminjaman `BERJALAN` atau `TERLAMBAT`, dan `pj_nama` sama dengan `peminjam_nama`. Aset `DALAM_PERBAIKAN` harus punya pemeliharaan `PROSES` atau `DILAPORKAN`. Seeder berjalan sebagai superuser sehingga boleh menulis `status` langsung.

### 10.3 Kerangka `seed.sql`

```sql
-- Aman dijalankan setelah `supabase db reset` (database kosong)
insert into public.categories (nama_kategori, umur_ekonomis_tahun) values
  ('Laptop', 4), ('PC Desktop', 5), ('Server', 5), ('Switch', 5),
  ('Router', 5), ('Printer', 4), ('Monitor', 5), ('Lisensi Software', 3)
on conflict (nama_kategori) do nothing;

insert into public.locations (nama_lokasi, departemen) values
  ('Ruang Server', 'TI'), ('Lab Komputer 1', 'Akademik'), ('Gudang TI', 'TI');

insert into public.vendors (nama, kontak) values
  ('PT Mitra Komputer', '021-5550101'), ('CV Jaringan Nusantara', '021-5550102');

-- kode_aset diisi trigger. Gunakan tanggal relatif.
insert into public.assets (nama, category_id, location_id, vendor_id, merek, model, tgl_beli, harga, garansi_sampai, kondisi, status, pj_nama)
select 'Laptop Dell Latitude 5420', c.id, l.id, v.id, 'Dell', 'Latitude 5420',
       current_date - 600, 14500000, current_date + 15, 'BAIK', 'TERSEDIA', null
from public.categories c, public.locations l, public.vendors v
where c.nama_kategori = 'Laptop' and l.nama_lokasi = 'Gudang TI' and v.nama = 'PT Mitra Komputer';

-- ...lanjutkan aset lain, lisensi, loans, maintenances
```

### 10.4 Kerangka `scripts/seed-users.js`

```js
import { createClient } from '@supabase/supabase-js';

const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const users = [
  { nama: 'Admin SIAT', email: 'admin@siat.test', role: 'ADMIN' },
  { nama: 'Budi Teknisi', email: 'staf1@siat.test', role: 'STAF_TI' },
  { nama: 'Sari Teknisi', email: 'staf2@siat.test', role: 'STAF_TI' },
];

for (const u of users) {
  const { data, error } = await admin.auth.admin.createUser({
    email: u.email, password: 'Password123!', email_confirm: true,
  });
  if (error) { console.log(`Lewati ${u.email}: ${error.message}`); continue; }
  const { error: e2 } = await admin.from('profiles').insert({ id: data.user.id, nama: u.nama, email: u.email, role: u.role });
  if (e2) console.error(e2.message);
}
console.log('Seed pengguna selesai');
```

**Penting:** password `Password123!` hanya untuk development dan demo. Ganti sebelum dipakai di proyek publik. Skrip ini aman dijalankan ulang (akun yang sudah ada dilewati).

## 11. Migrasi dan Pengelolaan Skema

| Langkah | Perintah |
|---|---|
| Buat migrasi baru | `npx supabase migration new nama_perubahan` |
| Terapkan semua migrasi + seed (lokal, **menghapus data**) | `npx supabase db reset` |
| Hubungkan ke proyek cloud | `npx supabase link --project-ref <ref>` |
| Terapkan migrasi ke cloud | `npx supabase db push` |
| Lihat perbedaan skema lokal dan cloud | `npx supabase db diff` |
| Jalankan tes pgTAP | `npx supabase test db` |

**Urutan berkas migrasi** (mengikuti `TASKS.md` dan PC-007):

1. **T1.1 — Skema dan baseline security:** fungsi pembantu dasar (`today_wib`, `set_updated_at`), enum, 12 tabel, indeks, constraint, dan trigger `set_updated_at` (bagian 7 dan 9.1). Aktifkan RLS dan cabut hak akses klien pada objek SIAT dalam migrasi pembuatan objek sesuai bagian 9.7.1.
2. **T1.2 — Fungsi pembantu:** `is_active_staff`, `is_admin`, `write_audit`, `notify_staff` (bagian 9.1). Terapkan pembatasan hak eksekusi sejak fungsi dibuat.
3. **T1.3 — Trigger aset:** kode aset otomatis dan validasi aset (bagian 9.2). Pertahankan baseline security.
4. **T1.4 — Trigger audit:** `audit_row_change` dan trigger audit CRUD (bagian 9.2). Pertahankan baseline security.
5. **T1.5 — Final access configuration:** verifikasi baseline security, lalu terapkan GRANT tabel dan kolom, kebijakan RLS, dan hak eksekusi fungsi yang diizinkan sesuai bagian 9.7.2 dan 9.7.3.
6. **T1.6 — Storage:** bucket foto aset dan kebijakan akses Storage (bagian 9.8).
7. **Fase berikutnya — RPC:** peminjaman, pemeliharaan, aset, monitoring, laporan, dan import sesuai urutan `TASKS.md`. Terapkan pembatasan dan pemberian hak eksekusi yang sesuai dalam migrasi pembuatan fungsi.
8. **Fase berikutnya — Job dan jadwal:** sesuai urutan `TASKS.md` dan bagian 9.8.

Fungsi `today_wib` dibuat sebelum tabel `loans` karena digunakan sebagai nilai default. Fungsi `set_updated_at` dibuat sebelum trigger yang menggunakannya.

Seeder (T1.7) dan pengujian pgTAP (T1.8) tetap mengikuti urutan `TASKS.md`. Verifikasi baseline security dilakukan pada T1.1 sampai T1.4, sedangkan verifikasi konfigurasi akses final dilakukan pada T1.5 sesuai bagian 9.7.3.

**Aturan kerja:**

- Folder `supabase/migrations` ikut di-commit ke Git.
- Satu perubahan skema, satu migrasi, dengan nama yang jelas.
- Pembuatan objek database SIAT dan penerapan baseline security pada objek tersebut dilakukan dalam migrasi yang sama sesuai PC-007.
- Jangan memberikan hak akses klien sebelum tahap konfigurasi akses yang diizinkan. Verifikasi hak akses efektif sesuai bagian 9.7.3.
- Jangan edit migrasi yang sudah diterapkan; buat migrasi baru untuk memperbaikinya.
- Jangan mengubah skema lewat Studio di proyek cloud. Jika terpaksa mencoba di Studio, salin hasilnya ke berkas migrasi dengan `db diff`.

## 12. Backup dan Pemulihan

| Kebutuhan | Cara |
|---|---|
| Backup dari cloud | `npx supabase db dump -f backup_siat_2026-12-06.sql` (skema), tambah `--data-only` untuk data. Backup otomatis juga tersedia sesuai paket proyek |
| Restore | Jalankan berkas SQL pada database kosong (`psql`) atau gunakan fitur restore di dashboard |
| Jadwal | Harian (fitur backup Supabase atau skrip terjadwal) |
| Foto aset | Berada di Supabase Storage, ikut dalam backup proyek. Unduh bucket secara manual bila perlu |
| Sebelum demo atau presentasi | Backup manual agar data aman bila terjadi kesalahan |

## 13. Pemetaan Kebutuhan PRD ke Tabel

| Kebutuhan | Tabel utama |
|---|---|
| FR-01 s/d FR-04 (auth dan pengguna) | `auth.users` (Supabase), `profiles` |
| FR-05 s/d FR-07 (master data) | `categories`, `locations`, `vendors` |
| FR-08 s/d FR-12 (aset, kode, QR) | `assets`, `asset_counters` |
| FR-13 (riwayat aset) | `loans`, `maintenances`, `asset_transfers` |
| FR-14 (import) | `assets` (tulis massal lewat `import_assets`) |
| FR-15 s/d FR-19 (peminjaman, overdue) | `loans`, `assets` |
| FR-20 (perpindahan) | `asset_transfers`, `assets` |
| FR-21 s/d FR-24 (pemeliharaan) | `maintenances`, `assets` |
| FR-25 s/d FR-30 (pemantauan) | Agregasi dari `assets`, `licenses`, `loans`, `maintenances`, `categories` |
| FR-31, FR-32 (notifikasi) | `notifications` |
| FR-33 s/d FR-35 (laporan) | Query atas `assets`, `loans`, `maintenances`, `licenses` |
| FR-36, FR-37 (audit log) | `audit_logs` |
| FR-38 (stock opname) | `assets` (lookup by `kode_aset`) |

## 14. Pengembangan Lanjutan

- Tabel `stock_opnames` dan `stock_opname_items` untuk menyimpan hasil pencocokan fisik secara permanen (FR-38).
- Tabel `device_heartbeats` untuk monitoring perangkat real-time jika fitur ping/heartbeat ditambahkan.
- Tabel `borrowers` (daftar peminjam tetap) agar nama, unit, dan kontak peminjam tidak diketik berulang.
- Peran dan alur tambahan (misal Manajer dengan persetujuan peminjaman atau penghapusan aset) dengan menambah nilai `app_role`, kebijakan RLS, dan tabel `disposal_requests`.
- Tabel `attachments` untuk dokumen terkait aset (kwitansi, kartu garansi) di Supabase Storage.
- Partisi atau pengarsipan `audit_logs` jika datanya sudah sangat besar.
