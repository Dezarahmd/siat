# API: SIAT (Sistem Informasi Aset TI)

Dokumen ini berisi kontrak data SIAT: cara frontend membaca dan menulis data lewat Supabase (query tabel, fungsi RPC, Storage, dan Edge Function), hak akses, parameter, hasil, dan aturan validasi. Berdasarkan `PRD.md`, `ARCHITECTURE.md` (bagian 8), dan `DATABASE.md`.

Versi 2.1 | Status: Draft

> **Dokumen terkait:** `PRD.md` (kebutuhan), `TECH_STACK.md` (teknologi), `ARCHITECTURE.md` (arsitektur dan daftar operasi ringkas), `DATABASE.md` (skema, enum, RLS, dan isi fungsi SQL), `DESIGN.md` (antarmuka yang memakai kontrak ini), `TASKS.md` (urutan pengerjaan). Nama field, enum, dan aturan status pada dokumen ini mengikuti `DATABASE.md`.

## Daftar Isi

1. [Konvensi Umum](#1-konvensi-umum)
2. [Auth](#2-auth)
3. [Users (Edge Function)](#3-users-edge-function)
4. [Data Master](#4-data-master)
5. [Assets](#5-assets)
6. [Loans](#6-loans)
7. [Maintenances](#7-maintenances)
8. [Licenses](#8-licenses)
9. [Monitoring](#9-monitoring)
10. [Notifications](#10-notifications)
11. [Reports](#11-reports)
12. [Audit Logs](#12-audit-logs)
13. [Admin Jobs](#13-admin-jobs)
14. [Matriks Hak Akses](#14-matriks-hak-akses)
15. [Contoh Pemakaian di Frontend dan curl](#15-contoh-pemakaian-di-frontend-dan-curl)
16. [Checklist Pengujian](#16-checklist-pengujian)

## 1. Konvensi Umum

### 1.1 Dasar

| Hal | Aturan |
|---|---|
| Backend | Proyek Supabase. URL dan kunci anon dibaca dari `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` |
| Klien | Satu instance `supabase-js` di `client/src/lib/supabase.js`. Kode halaman tidak memanggilnya langsung, tetapi lewat `api/*.js` dan hook TanStack Query |
| Jenis akses | (1) **Query tabel** `supabase.from('tabel')` untuk baca dan CRUD sederhana, (2) **RPC** `supabase.rpc('fungsi', {...})` untuk transaksi dan agregasi, (3) **Storage** untuk foto, (4) **Edge Function** `admin-users` untuk akun pengguna |
| Autentikasi | Sesi Supabase Auth. `supabase-js` menambahkan header `Authorization: Bearer <JWT>` otomatis. Tidak ada cookie sesi |
| Penamaan field | `snake_case` (`kode_aset`, `tgl_beli`), sama dengan kolom database. Nama parameter RPC diawali `p_` |
| ID | Integer (`profiles.id` dan `user_id` berupa uuid) |
| Tanggal (`date`) | Dikirim dan diterima sebagai string `YYYY-MM-DD` (tanpa zona waktu, tidak bergeser) |
| Waktu (`timestamptz`) | String ISO 8601 (UTC). Ditampilkan dalam WIB oleh frontend |
| Uang (`harga`, `biaya`) | Number (rupiah). Boleh desimal 2 digit |
| Password | Tidak pernah ada di tabel aplikasi maupun respons |
| Aset aktif | `deleted_at is null`. Semua daftar dan detail aset di frontend menambahkan filter ini lewat satu helper |

### 1.2 Bentuk Hasil dan Error

`supabase-js` selalu mengembalikan `{ data, error, count }`. Lapisan `api/*.js` mengubah `error` menjadi objek `AppError` yang seragam sebelum dilempar ke hook:

```js
// bentuk AppError (client/src/lib/errors.js)
{ status: 409, code: 'PT409', message: 'Aset tidak tersedia', field: undefined, errors: undefined }
```

| Sumber | Bentuk |
|---|---|
| Query tabel | `data` berupa objek atau larik. `count` terisi bila memakai `{ count: 'exact' }` |
| RPC | `data` berupa nilai yang dikembalikan fungsi (umumnya `jsonb` berisi objek dengan kunci `snake_case`) |
| Error database | `error = { message, code, details, hint }`. Untuk `raise exception` kustom, `message` sudah berbahasa Indonesia dan siap ditampilkan |
| Edge Function | Sukses `{ "message": "...", "data": { ... } }`. Error `{ "message": "...", "errors": [ { "field": "email", "message": "..." } ] }` (`errors` hanya pada validasi, HTTP 400) |

**Daftar dengan paginasi** dibentuk oleh `api/*.js` menjadi `{ data: [...], meta: { page, limit, total } }`, dengan `total` dari `count`.

### 1.3 Paginasi, Sorting, dan Pencarian

| Parameter | Default | Keterangan |
|---|---|---|
| `page` | 1 | Nomor halaman, mulai dari 1. Diterjemahkan ke `.range(from, to)` |
| `limit` | 10 | Jumlah per halaman, maksimal 100 |
| `sort_by` | `created_at` | Kolom pengurutan dari **daftar putih** tiap daftar (disebutkan di bawah) |
| `order` | `desc` | `asc` atau `desc` |
| `search` | kosong | Pencarian teks dengan `ilike` (field yang dicari disebutkan tiap daftar) |

Nama parameter yang sama dipakai di query string URL frontend (`?category_id=2&status=TERSEDIA&page=1`).

### 1.4 Kode Error dan Status HTTP

| Kode (`error.code`) | HTTP | Arti |
|---|---|---|
| `PT400` | 400 | Input tidak valid atau aturan input dilanggar (raise di fungsi atau trigger) |
| `PT403` | 403 | Peran tidak punya akses (raise di fungsi) |
| `PT404` | 404 | Data tidak ditemukan |
| `PT409` | 409 | Konflik dengan keadaan data (aset tidak tersedia, status tidak valid, kategori tidak aktif, dst) |
| `23505` | 409 | Pelanggaran unik (nama kategori ganda, email ganda) |
| `23503` | 409 | Pelanggaran relasi (menghapus master yang masih dipakai, atau merujuk data yang tidak ada) |
| `23514` | 400 | Pelanggaran `check` (seat melebihi jumlah, garansi sebelum tanggal beli, harga negatif) |
| `42501` | 403 (401 bila tanpa login) | Hak ditolak oleh `GRANT` atau RLS (misal mengubah kolom `status` langsung, atau Staf TI membuka `audit_logs`) |
| `PGRST301` atau JWT kedaluwarsa | 401 | Sesi tidak valid atau habis |
| (Auth) 429 | 429 | Terlalu banyak percobaan (rate limit bawaan Supabase Auth) |
| 5xx | 5xx | Kesalahan server |

Kode `PT###` dipetakan PostgREST menjadi status HTTP sesuai angkanya. Query yang dibatasi RLS saat **membaca** tidak melempar error, tetapi mengembalikan larik kosong.

### 1.5 Enum

| Enum | Nilai |
|---|---|
| `app_role` | `ADMIN`, `STAF_TI` |
| `asset_status` | `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, `DIHAPUS` |
| `asset_condition` | `BAIK`, `CUKUP`, `RUSAK_RINGAN`, `RUSAK_BERAT` |
| `loan_status` | `BERJALAN`, `TERLAMBAT`, `DIKEMBALIKAN` |
| `maintenance_type` | `KOREKTIF`, `PREVENTIF` |
| `maintenance_status` | `DIJADWALKAN`, `DILAPORKAN`, `PROSES`, `SELESAI`, `DIBATALKAN` |
| `maintenance_result` | `BERHASIL`, `GAGAL` |

### 1.6 Pesan Error yang Umum dan Pemetaannya

| Situasi | Kode | Pesan yang ditampilkan |
|---|---|---|
| Tidak ada sesi atau sesi habis | 401 | `Sesi berakhir, silakan masuk lagi.` |
| Peran tidak sesuai | 403 | `Tidak punya akses` |
| ID tidak ada | 404 | `Aset tidak ditemukan` |
| Data unik bentrok | 409 | Dari nama constraint (tabel di bawah) |
| Login terlalu sering | 429 | `Terlalu banyak percobaan, coba lagi nanti` |

**Pemetaan nama constraint ke pesan** (di `lib/errors.js`):

| Constraint | Pesan |
|---|---|
| `categories_nama_kategori_key` | `Nama kategori sudah ada` |
| `profiles_email_key` | `Email sudah dipakai` |
| `licenses_seat_check` | `Seat terpakai melebihi jumlah seat` |
| `assets_garansi_check` | `Garansi tidak boleh sebelum tanggal beli` |
| `loans_asset_aktif_uk` | `Aset sudah memiliki peminjaman aktif` |
| `23503` pada `DELETE` master | `{Kategori} masih dipakai oleh N aset. Nonaktifkan saja.` (N dari query `count` ke `assets`) |

Tiap bagian di bawah hanya mencantumkan error yang spesifik untuk operasi tersebut.

## 2. Auth

### 2.1 Login (FR-01)

Akses: publik.

```js
const { data, error } = await supabase.auth.signInWithPassword({ email, password });
```

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| email | string | Ya | Format email |
| password | string | Ya | Tidak kosong |

**Setelah berhasil:** `AuthContext` membaca profil sendiri (`from('profiles').select('id, nama, email, role, is_active').eq('id', user.id).single()`). Jika profil tidak ada atau `is_active = false`, frontend langsung `signOut()` dan menampilkan `Akun dinonaktifkan. Hubungi Admin.`

**Error:**

| Sumber | Pesan ditampilkan |
|---|---|
| `Invalid login credentials` (email tidak ada **atau** password salah) | `Email atau password salah` (pesan sama untuk keduanya) |
| Akun di-ban (dinonaktifkan Admin) | `Akun dinonaktifkan. Hubungi Admin.` |
| 429 | `Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi.` |

Rate limit login memakai batas bawaan Supabase Auth (diatur di dashboard), bukan angka khusus aplikasi.

### 2.2 Logout

Akses: login. `await supabase.auth.signOut()`, lalu hapus cache TanStack Query.

### 2.3 Pulihkan Sesi

Dipanggil saat aplikasi dibuka: `supabase.auth.getSession()`, lalu langganan `supabase.auth.onAuthStateChange(...)`. Profil dibaca seperti pada 2.1. Peran selalu diambil dari `profiles.role`, **tidak** dari data yang bisa diubah klien.

### 2.4 Ubah Profil Sendiri (FR-04)

Akses: login.

```js
await supabase.from('profiles').update({ nama }).eq('id', userId);
```

| Field | Tipe | Aturan |
|---|---|---|
| nama | string | 2 sampai 100 karakter |

Hanya kolom `nama` yang di-grant untuk update. **Email diubah Admin** lewat Edge Function (bagian 3.3) karena email login harus tetap sinkron dengan `auth.users`.

### 2.5 Ganti Password Sendiri (FR-04)

Akses: login.

1. Verifikasi password lama: `signInWithPassword({ email, password: passwordLama })`. Gagal berarti `Password lama salah` (400).
2. `supabase.auth.updateUser({ password: passwordBaru })`.

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| passwordLama | string | Ya | Harus cocok dengan password saat ini |
| passwordBaru | string | Ya | Minimal 8 karakter, tidak boleh sama dengan password lama |

### 2.6 Batas Sesi

Access token berumur 1 jam (`jwt_expiry = 3600`) dan diperbarui otomatis. Frontend juga mencatat aktivitas pengguna dan memanggil `signOut()` setelah **30 menit tidak aktif** (memenuhi kebutuhan sesi dengan timeout di PRD bagian 8). Saat tab kembali aktif, `AuthContext` memeriksa ulang `is_active` pada profil.

## 3. Users (Edge Function)

Akun Auth hanya bisa dibuat atau diubah dengan `service_role`, yang tidak boleh ada di browser. Karena itu operasi tulis akun lewat Edge Function **`admin-users`**. Membaca daftar pengguna cukup lewat query tabel `profiles`.

### 3.1 Daftar Pengguna (FR-03)

Akses: `ADMIN` (RLS: Staf TI hanya melihat profilnya sendiri).

```js
supabase.from('profiles').select('id, nama, email, role, is_active, created_at', { count: 'exact' })
```

**Parameter:** `search` (nama atau email), `role`, `is_active` (`true` atau `false`), `page`, `limit`, `sort_by` (`nama`, `email`, `created_at`), `order`.

```json
{
  "data": [
    { "id": "5b9c5a52-1d0b-4c2e-8c1e-0f3d9b7d0a11", "nama": "Budi Teknisi", "email": "staf1@siat.test",
      "role": "STAF_TI", "is_active": true, "created_at": "2026-11-20T03:12:45.000Z" }
  ],
  "meta": { "page": 1, "limit": 10, "total": 3 }
}
```

### 3.2 Panggilan Edge Function

```js
const { data, error } = await supabase.functions.invoke('admin-users', { body: { action: 'create', ... } });
// jika error: const info = await error.context.json();  // { message, errors? }
```

Fungsi memverifikasi JWT pemanggil, lalu memastikan profilnya `ADMIN` dan `is_active`. Selain itu ditolak `403 Tidak punya akses`. Semua aksi menulis `audit_logs` (memakai `service_role`).

### 3.3 `action: "create"`: Tambah Pengguna (FR-03)

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| nama | string | Ya | 2 sampai 100 karakter |
| email | string | Ya | Format email, unik |
| password | string | Ya | Minimal 8 karakter |
| role | `app_role` | Ya | `ADMIN` atau `STAF_TI` |

Fungsi membuat akun Auth (`email_confirm: true`), lalu menulis `profiles`. Jika penulisan profil gagal, akun Auth yang baru dibuat dihapus kembali.

**Response 201:** `{ "message": "Pengguna berhasil ditambahkan", "data": { "id": "...", "nama": "...", "email": "...", "role": "STAF_TI", "is_active": true } }`

**Error:** 400 validasi, 409 `Email sudah dipakai`. Audit: `CREATE_USER`.

### 3.4 `action: "update"`: Ubah atau Nonaktifkan (FR-03)

Body: `id` (wajib) dan minimal satu dari `nama`, `email`, `role`, `is_active`.

**Aturan:**

- Pengguna **dinonaktifkan** lewat `is_active: false`, tidak dihapus. Fungsi juga memberi `ban_duration` panjang pada akun Auth agar token penyegar tidak bisa dipakai; mengaktifkan kembali mencabut ban.
- Admin tidak boleh menonaktifkan atau menurunkan peran dirinya sendiri (400 `Tidak bisa mengubah akun sendiri dari sini`).
- Pengguna yang dinonaktifkan langsung kehilangan akses: RLS dan semua RPC memeriksa `is_active`, dan frontend memaksa logout pada pemeriksaan berikutnya.
- Perubahan `email` memperbarui `auth.users` dan `profiles` bersamaan.

**Response 200:** objek pengguna terbaru. Audit: `UPDATE_USER`.

### 3.5 `action: "reset_password"`: Reset Password (FR-03)

| Field | Tipe | Aturan |
|---|---|---|
| id | uuid | Wajib |
| password_baru | string | Opsional, minimal 8 karakter. Jika kosong, fungsi membuat password sementara acak |

```json
{ "message": "Password berhasil direset", "data": { "password_sementara": "Xk92-mQ7a-Lp3d" } }
```

`password_sementara` hanya muncul jika `password_baru` tidak dikirim, dan hanya tampil sekali. Audit: `RESET_PASSWORD`.

## 4. Data Master

Tiga tabel dengan pola identik: `categories`, `locations`, dan `vendors`. (FR-05, FR-06, FR-07)

| Operasi | Panggilan | Akses |
|---|---|---|
| Daftar | `from(tabel).select('*', { count: 'exact' })` | `ADMIN`, `STAF_TI` |
| Detail | `from(tabel).select('*').eq('id', id).single()` | `ADMIN`, `STAF_TI` |
| Tambah | `from(tabel).insert(values).select().single()` | `ADMIN`, `STAF_TI` |
| Ubah atau nonaktifkan | `from(tabel).update(values).eq('id', id).select().single()` | `ADMIN`, `STAF_TI` |
| Hapus | `from(tabel).delete().eq('id', id)` | `ADMIN`, `STAF_TI` |

**Parameter daftar:** `search`, `is_active`, `page`, `limit`, `sort_by`, `order`. Untuk dropdown pakai `limit=100` dan `is_active=true`.

### 4.1 Field per Resource

| Tabel | Field | Aturan |
|---|---|---|
| `categories` | `nama_kategori` (wajib, unik), `umur_ekonomis_tahun` (integer 1 sampai 30, default 4), `is_active` | |
| `locations` | `nama_lokasi` (wajib), `departemen` (opsional), `is_active` | |
| `vendors` | `nama` (wajib), `kontak` (opsional), `alamat` (opsional), `is_active` | |

**Contoh tambah kategori**

```js
await supabase.from('categories').insert({ nama_kategori: 'Laptop', umur_ekonomis_tahun: 4 }).select().single();
// data: { id: 1, nama_kategori: 'Laptop', umur_ekonomis_tahun: 4, is_active: true, ... }
```

### 4.2 Aturan Hapus

- `DELETE` hanya berhasil jika data master **belum dipakai** (aset, atau perpindahan untuk lokasi). Jika dipakai, database menolak dengan kode `23503`.
- Frontend lalu menghitung pemakaiannya (`select('id', { count: 'exact', head: true }).eq('category_id', id)`) dan menampilkan: `Kategori masih dipakai oleh 12 aset. Nonaktifkan saja.` UI menawarkan `update({ is_active: false })`.
- Data master nonaktif tidak muncul di dropdown pembuatan aset baru (`is_active = true`), tetapi tetap tampil pada aset lama.

**Error umum:** 409 `Nama kategori sudah ada` (kategori dengan nama yang sama).

## 5. Assets

### 5.1 Daftar Aset (FR-11)

Akses: `ADMIN`, `STAF_TI` (semua aset aktif).

```js
const SELECT_ASET = `*,
  category:categories(id, nama_kategori, umur_ekonomis_tahun),
  location:locations(id, nama_lokasi, departemen),
  vendor:vendors(id, nama)`;

let q = supabase.from('assets').select(SELECT_ASET, { count: 'exact' }).is('deleted_at', null);
if (search) {
  const s = escapeLike(search);
  q = q.or(`kode_aset.ilike.%${s}%,nama.ilike.%${s}%,merek.ilike.%${s}%,model.ilike.%${s}%,serial_number.ilike.%${s}%`);
}
if (status) q = q.eq('status', status);          // dst. untuk filter lain
q = q.order(sortBy, { ascending: order === 'asc' }).range(from, to);
```

`escapeLike` menghapus karakter `, ( ) "` dan meng-escape `%`, `_`, dan `\` agar input pengguna tidak merusak filter `.or()`.

**Parameter**

| Parameter | Tipe | Keterangan |
|---|---|---|
| search | string | Mencari di `kode_aset`, `nama`, `merek`, `model`, `serial_number` |
| category_id | integer | Filter kategori |
| location_id | integer | Filter lokasi |
| vendor_id | integer | Filter vendor |
| status | `asset_status` | Filter status |
| kondisi | `asset_condition` | Filter kondisi |
| pj_nama | string | Filter penanggung jawab (`ilike`) |
| sort_by | string | `kode_aset`, `nama`, `tgl_beli`, `harga`, `garansi_sampai`, `created_at` |
| order | string | `asc` atau `desc` |
| page, limit | integer | Paginasi |

Contoh: `?search=dell&category_id=2&status=TERSEDIA&sort_by=tgl_beli&order=desc&page=1&limit=10`

**Umur aset:** indikator masa pakai dihitung di frontend dari `tgl_beli` dan `category.umur_ekonomis_tahun` dengan fungsi `hitungUmur()` (`lib/format.js`): `tahun = (hari_ini_WIB - tgl_beli) / 365.25` dan `persen_umur_ekonomis = round(tahun / umur_ekonomis_tahun * 100)`. Rumus ini sama dengan yang dipakai `monitoring_end_of_life` di database.

Pencarian tepat dengan kode aset (untuk stock opname lewat scan QR, FR-38): `?search=AST-2026-0012`.

**Hasil (satu item)**

```json
{
  "id": 12,
  "kode_aset": "AST-2026-0012",
  "nama": "Laptop Dell Latitude 5420",
  "merek": "Dell",
  "model": "Latitude 5420",
  "serial_number": "5CD1234XYZ",
  "tgl_beli": "2025-03-10",
  "harga": 14500000,
  "garansi_sampai": "2027-03-10",
  "kondisi": "BAIK",
  "status": "TERSEDIA",
  "pj_nama": null,
  "foto": "assets/12/9f2c1a.jpg",
  "category": { "id": 1, "nama_kategori": "Laptop", "umur_ekonomis_tahun": 4 },
  "location": { "id": 3, "nama_lokasi": "Gudang TI", "departemen": "TI" },
  "vendor": { "id": 2, "nama": "PT Mitra Komputer" }
}
```

`foto` berisi path objek di Storage. URL tampilnya diperoleh dengan `supabase.storage.from('asset-photos').getPublicUrl(foto).data.publicUrl`.

### 5.2 Tambah Aset (FR-08, FR-09, FR-10)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.from('assets').insert(values).select(SELECT_ASET).single();
```

| Field | Tipe | Wajib | Aturan |
|---|---|---|---|
| nama | string | Ya | 2 sampai 150 karakter |
| category_id | integer | Ya | Kategori ada dan aktif |
| location_id | integer | Ya | Lokasi ada dan aktif |
| vendor_id | integer | Tidak | Vendor ada |
| pj_nama | string | Tidak | Maksimal 100 karakter |
| merek | string | Tidak | Maksimal 100 karakter |
| model | string | Tidak | Maksimal 100 karakter |
| serial_number | string | Tidak | Maksimal 100 karakter |
| tgl_beli | string `YYYY-MM-DD` | Ya | Tidak boleh di masa depan |
| harga | number | Ya | Lebih dari atau sama dengan 0 |
| garansi_sampai | string `YYYY-MM-DD` | Tidak | Tidak boleh sebelum `tgl_beli` |
| kondisi | `asset_condition` | Tidak | Default `BAIK` |
| spesifikasi | string | Tidak | Teks bebas |

`kode_aset` dibuat otomatis oleh trigger dengan format `AST-{tahun}-{urutan 4 digit}`. `status` selalu dimulai dari `TERSEDIA`. Mengirim `kode_aset`, `status`, `foto`, atau `deleted_at` ditolak database (`42501`, karena kolom itu tidak di-grant untuk insert). `foto` diisi lewat update setelah berkas diunggah (5.6).

**Hasil:** objek aset lengkap (format 5.1, ditambah `spesifikasi`, `created_at`, `updated_at`).

**Error:** 400 `Tanggal beli tidak boleh di masa depan`, 400 `Garansi tidak boleh sebelum tanggal beli`, 409 `Kategori tidak aktif atau tidak ditemukan`, 409 `Lokasi tidak aktif atau tidak ditemukan`.

### 5.3 Detail Aset (FR-13)

Akses: `ADMIN`, `STAF_TI`.

```js
const { data: aset } = await supabase.from('assets').select(SELECT_ASET).eq('id', id).single();
const { data: loanAktif } = await supabase.from('loans')
  .select('id, peminjam_nama, peminjam_unit, tgl_pinjam, tgl_rencana_kembali, status')
  .eq('asset_id', id).in('status', ['BERJALAN', 'TERLAMBAT']).maybeSingle();
```

Hasil adalah objek aset (5.1) dengan tambahan `spesifikasi`, serta `loan_aktif` (objek peminjaman berstatus `BERJALAN` atau `TERLAMBAT`, atau `null`) yang digabung oleh `api/assets.js`. Aset yang sudah dihapus (`deleted_at` terisi) diperlakukan sebagai 404 oleh halaman detail.

### 5.4 Ubah Aset (FR-08)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.from('assets').update(values).eq('id', id).select(SELECT_ASET).single();
```

**Body:** `nama`, `category_id`, `vendor_id`, `merek`, `model`, `serial_number`, `tgl_beli`, `harga`, `garansi_sampai`, `kondisi`, `spesifikasi`, `foto` (semua opsional, minimal satu).

**Aturan:**

- `kode_aset`, `status`, `location_id`, `pj_nama`, dan `deleted_at` **tidak bisa diubah** lewat update. Database menolak dengan `42501` (kolom tidak di-grant). Status hanya berubah lewat RPC peminjaman, pemeliharaan, dan penghapusan. Lokasi dan penanggung jawab berubah lewat `transfer_asset` agar riwayatnya tercatat. Form ubah aset di UI tidak menampilkan kolom ini.
- Perubahan `category_id` ke kategori nonaktif ditolak (409).
- Aset yang sudah dihapus tidak bisa diubah (RLS, hasil 0 baris).

**Audit:** `UPDATE_ASSET` ditulis trigger.

### 5.5 Hapus Aset: RPC `delete_asset` (FR-08)

Akses: **`ADMIN`**. Soft delete (isi `deleted_at` dan ubah status menjadi `DIHAPUS`).

```js
await supabase.rpc('delete_asset', { p_asset_id: id });
```

**Aturan:** hanya aset berstatus `TERSEDIA` atau `RUSAK` yang bisa dihapus. Aset `DIPINJAM` atau `DALAM_PERBAIKAN` ditolak. `pj_nama` dikosongkan.

**Hasil:** `{ "asset": { "id": 12, "status": "DIHAPUS" } }`

**Error:** 403 `Hanya Admin yang dapat menghapus aset`, 404 `Aset tidak ditemukan`, 409 `Aset sedang dipinjam dan tidak dapat dihapus`, 409 `Aset sedang dalam perbaikan dan tidak dapat dihapus`. Audit: `DELETE_ASSET`.

Riwayat peminjaman dan pemeliharaan aset tetap tersimpan dan masih bisa muncul di laporan.

### 5.6 Foto Aset (FR-10)

Akses: `ADMIN`, `STAF_TI`. Unggah dilakukan **setelah** aset tersimpan (butuh `id`).

```js
const path = `assets/${assetId}/${crypto.randomUUID()}.jpg`;   // ekstensi sesuai tipe file
await supabase.storage.from('asset-photos').upload(path, file, { contentType: file.type, upsert: false });
await supabase.from('assets').update({ foto: path }).eq('id', assetId);
// jika sebelumnya ada foto lama: supabase.storage.from('asset-photos').remove([fotoLama])
```

| Aturan | Nilai |
|---|---|
| Tipe file | `image/jpeg`, `image/png` (dibatasi bucket dan divalidasi di klien) |
| Ukuran maksimal | 2 MB (frontend mengompres gambar sebelum unggah) |
| Nama file di Storage | Diacak oleh klien (`crypto.randomUUID()`) |

**Error:** 400 `Tipe file tidak didukung`, 400 `Ukuran file maksimal 2 MB`. Jika unggah gagal, aset tetap tersimpan dan UI menawarkan `Coba unggah lagi`.

### 5.7 Riwayat Aset (FR-13)

Akses: `ADMIN`, `STAF_TI`. Tiga query paralel yang digabung oleh `api/assets.js`:

```js
const [loans, maintenances, transfers] = await Promise.all([
  supabase.from('loans').select('*').eq('asset_id', id).order('created_at', { ascending: false }).limit(50),
  supabase.from('maintenances').select('*').eq('asset_id', id).order('created_at', { ascending: false }).limit(50),
  supabase.from('asset_transfers')
    .select('*, from_location:locations!from_location_id(id, nama_lokasi), to_location:locations!to_location_id(id, nama_lokasi)')
    .eq('asset_id', id).order('created_at', { ascending: false }).limit(50),
]);
```

**Hasil**

```json
{
  "loans": [
    { "id": 31, "status": "BERJALAN", "peminjam_nama": "Andi Prasetyo", "peminjam_unit": "Akademik",
      "tgl_pinjam": "2026-12-01", "tgl_rencana_kembali": "2026-12-10", "tgl_kembali": null }
  ],
  "maintenances": [
    { "id": 8, "jenis": "KOREKTIF", "status": "SELESAI", "deskripsi": "Layar berkedip",
      "tindakan": "Ganti kabel fleksibel", "biaya": 350000, "hasil": "BERHASIL",
      "tgl_mulai": "2026-09-02", "tgl_selesai": "2026-09-04" }
  ],
  "transfers": [
    { "id": 5, "from_location": { "id": 3, "nama_lokasi": "Gudang TI" },
      "to_location": { "id": 2, "nama_lokasi": "Lab Komputer 1" },
      "from_pj_nama": null, "to_pj_nama": "Andi Prasetyo", "alasan": "Penempatan baru",
      "created_at": "2026-08-15T02:00:00.000Z" }
  ]
}
```

### 5.8 Pindahkan Aset: RPC `transfer_asset` (FR-20)

Akses: `ADMIN`, `STAF_TI`. Catat perpindahan lokasi atau penanggung jawab.

```js
await supabase.rpc('transfer_asset', {
  p_asset_id: 12, p_to_location_id: 2, p_ubah_pj: true, p_to_pj_nama: 'Andi Prasetyo', p_alasan: 'Penempatan baru',
});
```

| Parameter | Tipe | Aturan |
|---|---|---|
| p_asset_id | integer | Wajib |
| p_to_location_id | integer | Opsional. Lokasi aktif |
| p_ubah_pj | boolean | Default `false`. `true` berarti penanggung jawab diganti sesuai `p_to_pj_nama` |
| p_to_pj_nama | text | Maksimal 100 karakter. `null` dengan `p_ubah_pj = true` berarti tidak ada penanggung jawab |
| p_alasan | text | Maksimal 255 karakter |

**Aturan:** minimal salah satu dari `p_to_location_id` atau `p_ubah_pj = true`. Aset berstatus `DIPINJAM` atau `DIHAPUS` tidak bisa dipindahkan (409). Fungsi menulis satu baris `asset_transfers` (berisi lokasi dan penanggung jawab asal) lalu memperbarui `location_id` dan `pj_nama` aset, dalam satu transaksi.

**Hasil**

```json
{
  "transfer": { "id": 6, "asset_id": 12, "from_location_id": 3, "to_location_id": 2,
                "from_pj_nama": null, "to_pj_nama": "Andi Prasetyo" },
  "asset": { "id": 12, "location_id": 2, "pj_nama": "Andi Prasetyo" }
}
```

**Error:** 400 `Isi lokasi tujuan atau penanggung jawab baru`, 409 `Aset sedang dipinjam dan tidak dapat dipindahkan`. Audit: `TRANSFER_ASSET`.

### 5.9 Import Aset: RPC `import_assets` (FR-14, prioritas Could have)

Akses: `ADMIN`, `STAF_TI`. File CSV (maksimal 5 MB) dibaca di browser dengan papaparse, lalu barisnya dikirim sebagai `jsonb`.

```js
await supabase.rpc('import_assets', { p_rows: rows });   // rows: larik objek
```

**Kolom file (baris pertama = header)**

| Kolom | Wajib | Keterangan |
|---|---|---|
| nama | Ya | |
| kategori | Ya | Dicocokkan dengan `nama_kategori` (tidak peka huruf besar-kecil) |
| lokasi | Ya | Dicocokkan dengan `nama_lokasi` |
| vendor | Tidak | Dicocokkan dengan `nama` vendor |
| merek, model, serial_number | Tidak | |
| tgl_beli | Ya | Format `YYYY-MM-DD` |
| harga | Ya | Angka |
| garansi_sampai | Tidak | Format `YYYY-MM-DD` |
| kondisi | Tidak | Salah satu `asset_condition`, default `BAIK` |
| spesifikasi | Tidak | |

**Aturan:** setiap baris divalidasi. Baris valid disimpan dalam satu transaksi (kode aset dibuat otomatis oleh trigger), baris tidak valid dilaporkan. Jika **semua** baris tidak valid, tidak ada yang disimpan.

**Hasil**

```json
{
  "total": 20, "berhasil": 18, "gagal": 2,
  "errors": [
    { "baris": 5, "pesan": "Kategori 'Laptopp' tidak ditemukan" },
    { "baris": 12, "pesan": "tgl_beli tidak valid" }
  ]
}
```

Nomor `baris` mengikuti nomor baris pada file (baris header = 1). Audit: `IMPORT_ASSET`.

## 6. Loans

Alur status: peminjaman dicatat langsung berstatus `BERJALAN`. Peminjaman `BERJALAN` yang melewati `tgl_rencana_kembali` menjadi `TERLAMBAT` (oleh job harian), lalu `DIKEMBALIKAN` saat aset dikembalikan. Tidak ada pengajuan dan persetujuan. Peminjam bukan pengguna sistem.

### 6.1 Daftar Peminjaman (FR-15 s/d FR-19)

Akses: `ADMIN`, `STAF_TI`.

```js
supabase.from('loans')
  .select('*, asset:assets(id, kode_aset, nama), pencatat:profiles!created_by(id, nama)', { count: 'exact' })
```

**Parameter**

| Parameter | Keterangan |
|---|---|
| search | `peminjam_nama` atau `peminjam_unit` (`ilike`) |
| status | `loan_status` |
| asset_id | Filter aset |
| overdue | `true` untuk yang terlambat: `.or('status.eq.TERLAMBAT,and(status.eq.BERJALAN,tgl_rencana_kembali.lt.<hari_ini>)')` |
| sort_by | `created_at`, `tgl_pinjam`, `tgl_rencana_kembali` |
| page, limit, order | Paginasi |

**Hasil (satu item)**

```json
{
  "id": 31,
  "asset_id": 12,
  "status": "BERJALAN",
  "peminjam_nama": "Andi Prasetyo",
  "peminjam_unit": "Akademik",
  "peminjam_kontak": "0812-0000-1111",
  "tgl_pinjam": "2026-12-01",
  "tgl_rencana_kembali": "2026-12-10",
  "tgl_kembali": null,
  "keperluan": "Dipakai untuk kegiatan seminar",
  "catatan": null,
  "kondisi_kembali": null,
  "created_at": "2026-12-01T08:15:00.000Z",
  "asset": { "id": 12, "kode_aset": "AST-2026-0012", "nama": "Laptop Dell Latitude 5420" },
  "pencatat": { "id": "5b9c5a52-1d0b-4c2e-8c1e-0f3d9b7d0a11", "nama": "Budi Teknisi" }
}
```

### 6.2 Catat Peminjaman: RPC `create_loan` (FR-15, FR-17, FR-18)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.rpc('create_loan', {
  p_asset_id: 12, p_peminjam_nama: 'Andi Prasetyo', p_peminjam_unit: 'Akademik',
  p_peminjam_kontak: '0812-0000-1111', p_tgl_pinjam: '2026-12-01',
  p_tgl_rencana_kembali: '2026-12-10', p_keperluan: 'Kegiatan seminar',
});
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_asset_id | integer | Ya | Aset ada dan berstatus `TERSEDIA` |
| p_peminjam_nama | text | Ya | Tidak kosong, maksimal 100 karakter |
| p_peminjam_unit | text | Tidak | Maksimal 100 karakter |
| p_peminjam_kontak | text | Tidak | Maksimal 100 karakter |
| p_tgl_pinjam | date | Tidak | Default hari ini (WIB). Tidak boleh di masa depan |
| p_tgl_rencana_kembali | date | Ya | Pada atau setelah `p_tgl_pinjam` |
| p_keperluan | text | Tidak | Alasan peminjaman |

**Aturan:** berjalan dalam satu transaksi. Baris aset dikunci (`for update`), status harus `TERSEDIA`. Hasil: peminjaman `BERJALAN` (`created_by` = pemanggil), aset `DIPINJAM` dan `pj_nama` = nama peminjam, dan aksi dicatat di audit log. Dua pencatatan bersamaan untuk aset yang sama: yang kedua mendapat 409.

**Hasil**

```json
{
  "loan": { "id": 31, "status": "BERJALAN", "tgl_pinjam": "2026-12-01", "tgl_rencana_kembali": "2026-12-10" },
  "asset": { "id": 12, "status": "DIPINJAM" }
}
```

**Error:** 400 `Nama peminjam wajib diisi`, 400 `Tanggal rencana kembali harus pada atau setelah tanggal pinjam`, 404 `Aset tidak ditemukan`, 409 `Aset tidak tersedia`. Audit: `CREATE_LOAN`.

### 6.3 Catat Pengembalian: RPC `return_loan` (FR-16, FR-17, FR-18)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.rpc('return_loan', {
  p_loan_id: 31, p_kondisi_kembali: 'RUSAK_RINGAN', p_tgl_kembali: '2026-12-08', p_catatan: 'Layar retak',
});
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_loan_id | integer | Ya | Peminjaman ada |
| p_kondisi_kembali | `asset_condition` | Ya | Kondisi aset saat dikembalikan |
| p_tgl_kembali | date | Tidak | Default hari ini. Tidak boleh sebelum `tgl_pinjam` dan tidak di masa depan |
| p_catatan | text | Tidak | |

**Aturan:** hanya peminjaman berstatus `BERJALAN` atau `TERLAMBAT`. Dalam satu transaksi: peminjaman menjadi `DIKEMBALIKAN` (`returned_by` terisi), `kondisi` aset diperbarui sesuai `p_kondisi_kembali`, dan `pj_nama` aset dikosongkan.

- `BAIK` atau `CUKUP`: aset kembali `TERSEDIA`.
- `RUSAK_RINGAN` atau `RUSAK_BERAT`: aset menjadi `DALAM_PERBAIKAN` dan tiket pemeliharaan `KOREKTIF` (status `DILAPORKAN`, `pelapor_nama` = nama peminjam) dibuat otomatis.

**Hasil**

```json
{
  "loan": { "id": 31, "status": "DIKEMBALIKAN", "tgl_kembali": "2026-12-08", "kondisi_kembali": "RUSAK_RINGAN" },
  "asset": { "id": 12, "status": "DALAM_PERBAIKAN", "kondisi": "RUSAK_RINGAN" },
  "maintenance": { "id": 15, "jenis": "KOREKTIF", "status": "DILAPORKAN" }
}
```

`maintenance` bernilai `null` jika tidak ada tiket yang dibuat.

**Error:** 404 `Peminjaman tidak ditemukan`, 409 `Peminjaman sudah dikembalikan`, 400 `Tanggal kembali tidak valid`. Audit: `RETURN_LOAN`.

## 7. Maintenances

### 7.1 Daftar Pemeliharaan (FR-21, FR-22, FR-23)

Akses: `ADMIN`, `STAF_TI`.

```js
supabase.from('maintenances')
  .select('*, asset:assets(id, kode_aset, nama), pencatat:profiles!reported_by(id, nama)', { count: 'exact' })
```

**Parameter:** `status`, `jenis`, `asset_id`, `from`, `to` (rentang `created_at`), `sort_by` (`created_at`, `tgl_mulai`, `jadwal_berikutnya`, `biaya`), `page`, `limit`, `order`.

**Hasil (satu item)**

```json
{
  "id": 15,
  "jenis": "KOREKTIF",
  "status": "DILAPORKAN",
  "deskripsi": "Layar retak setelah dipinjam",
  "pelapor_nama": "Andi Prasetyo",
  "tindakan": null,
  "teknisi": null,
  "biaya": 0,
  "tgl_mulai": null,
  "tgl_selesai": null,
  "jadwal_berikutnya": null,
  "hasil": null,
  "created_at": "2026-12-08T07:00:00.000Z",
  "asset": { "id": 12, "kode_aset": "AST-2026-0012", "nama": "Laptop Dell Latitude 5420" },
  "pencatat": { "id": "5b9c5a52-1d0b-4c2e-8c1e-0f3d9b7d0a11", "nama": "Budi Teknisi" }
}
```

### 7.2 Catat Kerusakan atau Jadwalkan Servis: RPC `create_maintenance` (FR-21, FR-23)

Akses: `ADMIN`, `STAF_TI` (keduanya boleh membuat `KOREKTIF` dan `PREVENTIF`).

```js
await supabase.rpc('create_maintenance', {
  p_asset_id: 12, p_jenis: 'KOREKTIF', p_deskripsi: 'Layar berkedip', p_pelapor_nama: 'Andi Prasetyo',
});
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_asset_id | integer | Ya | Aset aktif (bukan `DIHAPUS`) |
| p_jenis | `maintenance_type` | Tidak | Default `KOREKTIF` |
| p_deskripsi | text | Ya | Keluhan atau rencana servis |
| p_pelapor_nama | text | Tidak | Nama orang yang melaporkan kerusakan (untuk `KOREKTIF`), maksimal 100 karakter |
| p_jadwal_berikutnya | date | Wajib jika `PREVENTIF` | Tanggal servis berkala, hari ini atau setelahnya |

**Aturan status awal:** `KOREKTIF` mulai dari `DILAPORKAN`, `PREVENTIF` mulai dari `DIJADWALKAN`. Pembuatan tiket **tidak** langsung mengubah status aset. Status aset berubah saat perbaikan dimulai.

**Hasil:** objek pemeliharaan (`{ "maintenance": { ... } }`).

**Error:** 400 `Jadwal berikutnya wajib untuk servis berkala`, 404 `Aset tidak ditemukan`, 409 `Aset sudah dihapus`. Audit: `CREATE_MAINTENANCE`.

### 7.3 Mulai Perbaikan: RPC `start_maintenance` (FR-22, FR-24)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.rpc('start_maintenance', { p_id: 15, p_teknisi: 'CV Servis Laptop', p_tgl_mulai: '2026-12-09' });
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_id | integer | Ya | |
| p_teknisi | text | Tidak | Nama teknisi atau vendor, maksimal 100 karakter |
| p_tgl_mulai | date | Tidak | Default hari ini |

**Aturan:** status harus `DILAPORKAN` atau `DIJADWALKAN`. Dalam satu transaksi: pemeliharaan menjadi `PROSES` dan aset menjadi `DALAM_PERBAIKAN`.

**Hasil**

```json
{
  "maintenance": { "id": 15, "status": "PROSES", "tgl_mulai": "2026-12-09" },
  "asset": { "id": 12, "status": "DALAM_PERBAIKAN" }
}
```

**Error:** 409 `Aset sedang dipinjam, selesaikan pengembalian terlebih dahulu`, 409 `Status pemeliharaan tidak valid untuk aksi ini`. Audit: `START_MAINTENANCE`.

### 7.4 Selesaikan: RPC `complete_maintenance` (FR-22)

Akses: `ADMIN`, `STAF_TI`.

```js
await supabase.rpc('complete_maintenance', {
  p_id: 15, p_hasil: 'BERHASIL', p_tindakan: 'Ganti panel layar', p_biaya: 850000, p_tgl_selesai: '2026-12-11',
});
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_id | integer | Ya | |
| p_hasil | `maintenance_result` | Ya | `BERHASIL` atau `GAGAL` |
| p_tindakan | text | Ya | Tindakan yang dilakukan |
| p_biaya | numeric | Tidak | Default 0, tidak negatif |
| p_teknisi | text | Tidak | |
| p_tgl_selesai | date | Tidak | Default hari ini, tidak boleh sebelum `tgl_mulai` |
| p_kondisi_aset | `asset_condition` | Tidak | Kondisi aset setelah dikerjakan. Default `BAIK` jika `BERHASIL`, `RUSAK_BERAT` jika `GAGAL` |
| p_jadwal_berikutnya | date | Tidak | Hanya untuk `PREVENTIF`. Jika diisi, fungsi membuat jadwal berkala baru berstatus `DIJADWALKAN` |

**Aturan:** status harus `PROSES`. Dalam satu transaksi: pemeliharaan menjadi `SELESAI` (`hasil` terisi), lalu aset menjadi `TERSEDIA` jika `BERHASIL`, atau `RUSAK` jika `GAGAL` (aset yang sudah tidak dapat diperbaiki). Aset yang berstatus `RUSAK` kemudian dapat dihapus Admin lewat `delete_asset`.

**Hasil**

```json
{
  "maintenance": { "id": 15, "status": "SELESAI", "hasil": "BERHASIL", "biaya": 850000, "tgl_selesai": "2026-12-11" },
  "asset": { "id": 12, "status": "TERSEDIA", "kondisi": "BAIK" },
  "jadwal_baru": null
}
```

**Error:** 400 `Tindakan wajib diisi`, 400 `Jadwal berikutnya hanya untuk servis berkala`, 409 `Status pemeliharaan tidak valid untuk aksi ini`. Audit: `COMPLETE_MAINTENANCE`.

### 7.5 Batalkan: RPC `cancel_maintenance`

Akses: `ADMIN`, `STAF_TI`. Membatalkan tiket atau jadwal yang belum dikerjakan.

```js
await supabase.rpc('cancel_maintenance', { p_id: 15 });
```

**Aturan:** hanya status `DILAPORKAN` atau `DIJADWALKAN`. Pemeliharaan yang sudah `PROSES` tidak bisa dibatalkan (selesaikan dengan `GAGAL` jika perlu). Status aset umumnya tidak berubah, **kecuali** aset sedang `DALAM_PERBAIKAN` dan tidak ada tiket terbuka lain (`DILAPORKAN` atau `PROSES`): aset dikembalikan ke `TERSEDIA` agar tidak tertahan tanpa tiket.

**Hasil:** `{ "maintenance": { "id": 15, "status": "DIBATALKAN" }, "asset": { "id": 12, "status": "TERSEDIA" } }`

**Error:** 409 `Pemeliharaan yang sedang diproses tidak dapat dibatalkan`. Audit: `CANCEL_MAINTENANCE`.

## 8. Licenses

Akses seluruh operasi: `ADMIN`, `STAF_TI`. (FR-27) Memakai query tabel `licenses` (pola sama dengan data master).

| Operasi | Panggilan |
|---|---|
| Daftar | `from('licenses').select('*, asset:assets(id, kode_aset, nama)', { count: 'exact' })` |
| Detail | `.eq('id', id).single()` |
| Tambah | `.insert(values).select().single()` |
| Ubah | `.update(values).eq('id', id).select().single()` |
| Hapus | `.delete().eq('id', id)` |

**Parameter daftar:** `search` (nama software), `asset_id`, `expiring_in_days` (angka, tampilkan yang kedaluwarsa dalam N hari: `tgl_kedaluwarsa` antara hari ini dan hari ini + N), `sort_by` (`nama_software`, `tgl_kedaluwarsa`, `created_at`), `page`, `limit`, `order`.

**Body tambah dan ubah**

| Field | Tipe | Wajib (tambah) | Aturan |
|---|---|---|---|
| nama_software | string | Ya | Maksimal 150 karakter |
| asset_id | integer atau `null` | Tidak | Aset ada. `null` berarti lisensi berdiri sendiri |
| jenis | string | Tidak | Contoh: `perpetual`, `subscription`, `OEM` |
| jumlah_seat | integer | Ya | Minimal 1 |
| seat_terpakai | integer | Tidak | Default 0. Tidak boleh lebih dari `jumlah_seat` dan tidak boleh negatif |
| tgl_kedaluwarsa | string `YYYY-MM-DD` atau `null` | Tidak | `null` untuk lisensi tanpa batas waktu |
| keterangan | string | Tidak | |

`seat_tersisa` (`jumlah_seat - seat_terpakai`) dihitung di frontend untuk tampilan daftar. Contoh item:

```json
{
  "id": 3, "nama_software": "Microsoft Office 2021", "jenis": "perpetual",
  "jumlah_seat": 50, "seat_terpakai": 46, "tgl_kedaluwarsa": null, "asset": null
}
```

**Error:** 400 `Seat terpakai melebihi jumlah seat` (constraint `licenses_seat_check`). Audit: `CREATE_LICENSE`, `UPDATE_LICENSE`, `DELETE_LICENSE` (trigger).

## 9. Monitoring

Semua operasi di bagian ini hanya membaca data dan berupa RPC. Akses: `ADMIN`, `STAF_TI`. (FR-25 sampai FR-30)

### 9.1 `monitoring_summary()`

```js
const { data } = await supabase.rpc('monitoring_summary');
```

```json
{
  "total_aset": 54,
  "per_status": { "TERSEDIA": 30, "DIPINJAM": 15, "DALAM_PERBAIKAN": 5, "RUSAK": 4, "DIHAPUS": 0 },
  "per_kondisi": { "BAIK": 38, "CUKUP": 9, "RUSAK_RINGAN": 4, "RUSAK_BERAT": 3 },
  "per_kategori": [
    { "category_id": 1, "nama_kategori": "Laptop", "jumlah": 20 },
    { "category_id": 2, "nama_kategori": "PC Desktop", "jumlah": 12 }
  ],
  "peminjaman_aktif": 15,
  "peminjaman_terlambat": 2,
  "tiket_terbuka": 5,
  "servis_terlewat": 1,
  "garansi_segera_habis": 4,
  "lisensi_segera_kedaluwarsa": 2
}
```

Aset berstatus `DIHAPUS` tidak dihitung dalam `total_aset` dan `per_kategori`. `peminjaman_aktif` adalah jumlah peminjaman `BERJALAN` ditambah `TERLAMBAT`. `tiket_terbuka` adalah pemeliharaan `KOREKTIF` berstatus `DILAPORKAN` atau `PROSES`. Ambang "segera" adalah 30 hari.

### 9.2 `monitoring_warranty_expiring(p_days, p_limit, p_offset)` (FR-26)

`p_days` default 30, `p_limit` default 20, `p_offset` default 0.

Hasil: daftar aset dengan `garansi_sampai` antara hari ini dan N hari ke depan, diurutkan dari yang paling dekat.

```json
{
  "total": 4,
  "data": [
    { "id": 7, "kode_aset": "AST-2026-0007", "nama": "Server Dell PowerEdge", "garansi_sampai": "2026-12-20",
      "sisa_hari": 14, "nama_kategori": "Server", "nama_lokasi": "Ruang Server" }
  ]
}
```

### 9.3 `monitoring_license_expiring(p_days, p_limit, p_offset)` (FR-27)

Hasil: daftar lisensi yang akan kedaluwarsa, dengan `sisa_hari`, `jumlah_seat`, `seat_terpakai`, dan `seat_tersisa`. Bentuk `{ total, data }` seperti 9.2.

### 9.4 `monitoring_maintenance_overdue(p_limit, p_offset)` (FR-28)

Hasil: daftar pemeliharaan berstatus `DIJADWALKAN` yang `jadwal_berikutnya`-nya sudah lewat dari hari ini, dengan `hari_terlambat`, `kode_aset`, dan `nama` aset. Bentuk `{ total, data }`.

### 9.5 `monitoring_end_of_life(p_threshold, p_limit, p_offset)` (FR-29)

`p_threshold` default `0.9` (rentang 0.5 sampai 1.5). Hasil: aset yang umurnya sudah mencapai `p_threshold` kali umur ekonomis kategorinya, diurutkan dari persentase tertinggi.

```json
{
  "total": 6,
  "data": [
    { "id": 3, "kode_aset": "AST-2026-0003", "nama": "PC Desktop Lab 1-05", "tgl_beli": "2022-01-15",
      "umur_tahun": 4.9, "umur_ekonomis_tahun": 5, "persen_umur_ekonomis": 98, "nama_kategori": "PC Desktop" }
  ]
}
```

### 9.6 `monitoring_trends(p_months)` (FR-30)

`p_months` default 12 (12 bulan terakhir termasuk bulan berjalan).

```json
{
  "pengadaan": [
    { "bulan": "2026-01", "jumlah": 3, "total_harga": 36000000 },
    { "bulan": "2026-02", "jumlah": 0, "total_harga": 0 }
  ],
  "biaya_pemeliharaan": [
    { "bulan": "2026-01", "total_biaya": 350000 },
    { "bulan": "2026-02", "total_biaya": 0 }
  ]
}
```

Bulan tanpa data tetap dikembalikan dengan nilai 0 supaya grafik tidak bolong.

## 10. Notifications

### 10.1 Daftar Notifikasi (FR-31)

Akses: `ADMIN`, `STAF_TI`. Hanya notifikasi milik pengguna sendiri (RLS).

```js
supabase.from('notifications').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(from, to)
// jumlah belum dibaca (untuk badge):
supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('dibaca', false)
```

**Parameter:** `dibaca` (`true` atau `false`), `tipe`, `page`, `limit`.

```json
{
  "data": [
    { "id": 88, "tipe": "WARRANTY_EXPIRING", "pesan": "Garansi Server Dell PowerEdge habis dalam 14 hari",
      "ref_type": "asset", "ref_id": 7, "dibaca": false, "created_at": "2026-12-06T00:00:00.000Z" }
  ],
  "meta": { "page": 1, "limit": 10, "total": 12, "unread": 5 }
}
```

`meta.unread` dari query hitung kedua, dipakai untuk badge. Frontend memanggilnya berkala (polling TanStack Query, misal tiap 30 detik, berhenti saat tab tidak aktif).

`ref_type` dan `ref_id` dipakai frontend untuk membuat tautan ke halaman terkait (`asset` ke `/assets/:id`, `loan` ke `/loans`, `maintenance` ke `/maintenances`, `license` ke `/licenses`).

### 10.2 Daftar Tipe Notifikasi

Semua notifikasi dikirim ke **seluruh pengguna aktif** (Admin dan Staf TI), dibuat oleh job terjadwal.

| `tipe` | Pemicu |
|---|---|
| `LOAN_OVERDUE` | Job harian menandai peminjaman terlambat |
| `MAINTENANCE_DUE` | Jadwal servis jatuh tempo atau terlewat |
| `WARRANTY_EXPIRING` | Garansi habis dalam 30 hari |
| `LICENSE_EXPIRING` | Lisensi kedaluwarsa dalam 30 hari |
| `END_OF_LIFE` | Aset mencapai 90% umur ekonomis |

### 10.3 Tandai Dibaca

Akses: `ADMIN`, `STAF_TI` (hanya notifikasi miliknya; yang bukan miliknya tidak terpengaruh karena RLS).

```js
await supabase.from('notifications').update({ dibaca: true }).eq('id', id);
```

Hanya kolom `dibaca` yang boleh diubah.

## 11. Reports

Akses: `ADMIN`, `STAF_TI`. (FR-33, FR-34, FR-35) Data diambil lewat RPC, **pratinjau dan ekspor memakai data yang sama**. Berkas Excel dan PDF dibuat di browser (exceljs, jspdf + jspdf-autotable), dimuat hanya di halaman Laporan.

| RPC | Isi laporan | Kolom tanggal untuk filter periode |
|---|---|---|
| `report_assets` | Daftar aset | `tgl_beli` |
| `report_loans` | Riwayat peminjaman | `tgl_pinjam` |
| `report_maintenances` | Riwayat pemeliharaan dan biaya | `created_at` (tanggal WIB) |
| `report_licenses` | Daftar lisensi | `tgl_kedaluwarsa` |

**Parameter** (semuanya opsional)

| Parameter | Tipe | Keterangan |
|---|---|---|
| p_dari | date | Awal periode |
| p_sampai | date | Akhir periode (inklusif) |
| p_category_id | integer | Berlaku untuk laporan aset, peminjaman, dan pemeliharaan (berdasarkan kategori aset) |
| p_location_id | integer | Sama seperti di atas |
| p_status | string | Filter status sesuai jenis laporan |

```js
const { data } = await supabase.rpc('report_assets', { p_dari: '2026-01-01', p_sampai: '2026-12-31', p_category_id: 1 });
```

### 11.1 Bentuk Hasil

```json
{
  "judul": "Laporan Aset TI",
  "periode": { "dari": "2026-01-01", "sampai": "2026-12-31" },
  "dibuat_pada": "2026-12-06T04:10:00.000Z",
  "ringkasan": { "jumlah": 54, "total_nilai": 612500000 },
  "baris": [
    { "kode_aset": "AST-2026-0012", "nama": "Laptop Dell Latitude 5420", "kategori": "Laptop",
      "lokasi": "Gudang TI", "tgl_beli": "2025-03-10", "harga": 14500000, "status": "TERSEDIA", "kondisi": "BAIK" }
  ]
}
```

Kolom pada `ringkasan` dan `baris` menyesuaikan jenis laporan (misal laporan pemeliharaan memuat `total_biaya`). Laporan peminjaman dan pemeliharaan menyertakan aset yang sudah dihapus agar riwayat tetap lengkap.

### 11.2 Ekspor

Frontend memakai `hasil.baris` yang sama untuk membuat tabel di layar, berkas `.xlsx`, dan `.pdf`. Nama berkas: `laporan-aset-2026-12-06.xlsx`. PDF memuat judul, periode, ringkasan, tabel, dan tanggal cetak.

**Error:** 400 `Rentang tanggal tidak valid` (jika `p_dari` setelah `p_sampai`).

## 12. Audit Logs

### 12.1 Daftar Log (FR-37)

Akses: **`ADMIN`** (RLS: pengguna lain mendapat larik kosong atau `42501`).

```js
supabase.from('audit_logs')
  .select('*, user:profiles(id, nama)', { count: 'exact' })
  .order('created_at', { ascending: false })
```

**Parameter:** `user_id`, `tabel`, `aksi`, `dari`, `sampai` (rentang `created_at`), `page`, `limit`.

```json
{
  "data": [
    { "id": 340, "aksi": "CREATE_LOAN", "tabel": "loans", "record_id": "31",
      "detail": { "asset_id": 12, "peminjam_nama": "Andi Prasetyo", "status_sebelum": "TERSEDIA", "status_sesudah": "DIPINJAM" },
      "created_at": "2026-12-03T02:20:00.000Z", "user": { "id": "5b9c5a52-1d0b-4c2e-8c1e-0f3d9b7d0a11", "nama": "Budi Teknisi" } }
  ],
  "meta": { "page": 1, "limit": 10, "total": 340 }
}
```

`record_id` bertipe `string | null`. ID target berupa integer atau UUID direpresentasikan sebagai string. Nilai `null` digunakan untuk aksi tanpa target record tertentu.

`user` bernilai `null` untuk aksi yang dilakukan sistem (job terjadwal). Klien tidak punya hak insert, update, dan delete pada `audit_logs`. (FR-36)

### 12.2 Daftar Aksi yang Dicatat

| `aksi` | Tabel | Ditulis oleh |
|---|---|---|
| `CREATE_USER`, `UPDATE_USER`, `RESET_PASSWORD` | profiles | Edge Function `admin-users` |
| `CREATE_ASSET`, `UPDATE_ASSET` | assets | Trigger |
| `DELETE_ASSET` | assets | RPC `delete_asset` |
| `IMPORT_ASSET` | assets | RPC `import_assets` |
| `TRANSFER_ASSET` | asset_transfers | RPC `transfer_asset` |
| `CREATE_LOAN`, `RETURN_LOAN` | loans | RPC |
| `CREATE_MAINTENANCE`, `START_MAINTENANCE`, `COMPLETE_MAINTENANCE`, `CANCEL_MAINTENANCE` | maintenances | RPC |
| `CREATE_LICENSE`, `UPDATE_LICENSE`, `DELETE_LICENSE` | licenses | Trigger |
| `CREATE_MASTER`, `UPDATE_MASTER`, `DELETE_MASTER` | categories, locations, vendors | Trigger |
| `RUN_JOB` | (sistem) | RPC `run_jobs` |

## 13. Admin Jobs

### 13.1 RPC `run_jobs`

Akses: **`ADMIN`**. Memicu job terjadwal secara manual, berguna saat demo atau saat proyek sempat dijeda.

```js
await supabase.rpc('run_jobs', { p_job: 'all' });
```

| Parameter | Tipe | Wajib | Aturan |
|---|---|---|---|
| p_job | text | Tidak | `markOverdueLoans`, `checkWarrantyExpiry`, `checkLicenseExpiry`, `checkMaintenanceSchedule`, `checkEndOfLife`, atau `all` (default) |

**Hasil**

```json
{
  "hasil": [
    { "job": "markOverdueLoans", "diproses": 2, "notifikasi_baru": 4 },
    { "job": "checkWarrantyExpiry", "diproses": 4, "notifikasi_baru": 0 }
  ]
}
```

Job bersifat idempotent: menjalankannya berulang tidak membuat notifikasi ganda karena `dedup_key` yang unik (lihat `DATABASE.md` bagian 8). Karena itu `notifikasi_baru` bernilai 0 pada eksekusi kedua.

**Error:** 403 `Tidak punya akses` (bukan Admin), 400 `Nama job tidak dikenal`. Audit: `RUN_JOB`.

## 14. Matriks Hak Akses

Tanda: ✔ boleh, kosong = ditolak (hasil `PT403`, `42501`, atau larik kosong oleh RLS). Pengguna tanpa login ditolak di semua baris.

| Operasi | Admin | Staf TI |
|---|:---:|:---:|
| Login, logout, ubah nama, ganti password sendiri | ✔ | ✔ |
| Daftar semua pengguna (`profiles`) | ✔ | |
| Tambah, ubah, nonaktifkan, reset password pengguna (`admin-users`) | ✔ | |
| Baca data master | ✔ | ✔ |
| Tambah, ubah, hapus data master | ✔ | ✔ |
| Baca aset, detail, riwayat | ✔ | ✔ |
| Tambah dan ubah aset, foto, `transfer_asset`, `import_assets` | ✔ | ✔ |
| `delete_asset` | ✔ | |
| Baca peminjaman | ✔ | ✔ |
| `create_loan`, `return_loan` | ✔ | ✔ |
| Baca pemeliharaan | ✔ | ✔ |
| `create_maintenance`, `start_maintenance`, `complete_maintenance`, `cancel_maintenance` | ✔ | ✔ |
| Lisensi (baca dan tulis) | ✔ | ✔ |
| `monitoring_*` | ✔ | ✔ |
| Baca dan tandai dibaca notifikasi milik sendiri | ✔ | ✔ |
| `report_*` | ✔ | ✔ |
| Baca `audit_logs` | ✔ | |
| `run_jobs` | ✔ | |

## 15. Contoh Pemakaian di Frontend dan curl

### 15.1 Klien Supabase (`client/src/lib/supabase.js`)

```js
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);
```

### 15.2 Normalisasi Error (`client/src/lib/errors.js`)

```js
const HTTP_BY_CODE = { PT400: 400, PT403: 403, PT404: 404, PT409: 409, 23505: 409, 23503: 409, 23514: 400, 42501: 403 };

export class AppError extends Error {
  constructor(message, status = 500, code, errors) {
    super(message);
    this.status = status; this.code = code; this.errors = errors;
  }
}

export function toAppError(error) {
  if (!error) return null;
  const status = error.status || HTTP_BY_CODE[error.code] || 500;
  return new AppError(mapMessage(error) || error.message, status, error.code);
}
// mapMessage: cocokkan error.message/details dengan nama constraint pada bagian 1.6
```

### 15.3 Fungsi Pemanggil dan Hook

```js
// client/src/api/loans.js
import { supabase } from '@/lib/supabase';
import { toAppError } from '@/lib/errors';

export async function createLoan(v) {
  const { data, error } = await supabase.rpc('create_loan', {
    p_asset_id: v.asset_id, p_peminjam_nama: v.peminjam_nama, p_peminjam_unit: v.peminjam_unit || null,
    p_peminjam_kontak: v.peminjam_kontak || null, p_tgl_pinjam: v.tgl_pinjam,
    p_tgl_rencana_kembali: v.tgl_rencana_kembali, p_keperluan: v.keperluan || null,
  });
  if (error) throw toAppError(error);
  return data;
}

// client/src/hooks/useCreateLoan.js
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createLoan } from '@/api/loans';

export const useCreateLoan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createLoan,
    onSuccess: () => {
      ['loans', 'assets', 'asset', 'monitoring'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    },
  });
};
```

### 15.4 Ekspor Laporan Excel

```js
const hasil = await getReport('assets', filter);            // RPC report_assets
const { default: ExcelJS } = await import('exceljs');        // dimuat hanya saat dibutuhkan
const wb = new ExcelJS.Workbook();
const ws = wb.addWorksheet('Aset');
ws.columns = Object.keys(hasil.baris[0] ?? {}).map((k) => ({ header: k, key: k }));
hasil.baris.forEach((r) => ws.addRow(r));
const buf = await wb.xlsx.writeBuffer();
const url = URL.createObjectURL(new Blob([buf]));
const a = Object.assign(document.createElement('a'), { href: url, download: 'laporan-aset.xlsx' });
a.click();
URL.revokeObjectURL(url);
```

### 15.5 Menampilkan Error Validasi di Form (React Hook Form)

```js
try {
  await createAsset(values);
} catch (err) {
  if (err.errors) {
    err.errors.forEach((e) => form.setError(e.field, { message: e.message }));   // dari Edge Function
  } else {
    toast.error(err.message || 'Terjadi kesalahan');                              // pesan dari database
  }
}
```

### 15.6 Mencoba dengan curl

```bash
URL=http://127.0.0.1:54321
ANON=isi_anon_key

# Login, ambil access_token
TOKEN=$(curl -s -X POST "$URL/auth/v1/token?grant_type=password" \
  -H "apikey: $ANON" -H "Content-Type: application/json" \
  -d '{"email":"staf1@siat.test","password":"Password123!"}' | jq -r .access_token)

# Baca aset
curl "$URL/rest/v1/assets?select=*&status=eq.TERSEDIA&deleted_at=is.null&limit=5" \
  -H "apikey: $ANON" -H "Authorization: Bearer $TOKEN"

# Catat peminjaman (RPC)
curl -X POST "$URL/rest/v1/rpc/create_loan" \
  -H "apikey: $ANON" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"p_asset_id":12,"p_peminjam_nama":"Andi Prasetyo","p_tgl_rencana_kembali":"2026-12-20"}'
```

Di Postman atau Bruno, simpan `access_token` sebagai variabel dan kirim sebagai header `Authorization: Bearer ...` bersama `apikey`.

## 16. Checklist Pengujian

Skenario berikut diambil dari kriteria penerimaan di `PRD.md` dan dapat dijadikan dasar uji (pgTAP dengan `supabase test db`, atau manual lewat curl atau Postman). Skenario yang menyangkut akses diuji dengan tiga identitas: tanpa login, Staf TI, dan Admin.

| No | Skenario | Hasil yang diharapkan |
|---|---|---|
| 1 | Login dengan password salah, dan dengan email tidak terdaftar | Gagal dengan pesan sama (`Email atau password salah`) |
| 2 | Login berkali-kali dengan password salah dalam waktu singkat | Akhirnya 429 (rate limit bawaan Supabase Auth) |
| 3 | Baca `assets` dan panggil RPC tanpa login | Ditolak (`42501`, 401) |
| 4 | Staf TI memanggil Edge Function `admin-users` | 403 `Tidak punya akses` |
| 5 | Staf TI menambah aset | Berhasil, `kode_aset` terisi format `AST-{tahun}-{4 digit}`, status `TERSEDIA` |
| 6 | Update langsung kolom `status`, `kode_aset`, `location_id`, `pj_nama`, atau `deleted_at` pada aset | Ditolak (`42501`) |
| 7 | Insert aset dengan field `status` atau `kode_aset` | Ditolak (`42501`) |
| 8 | Catat peminjaman untuk aset `DIPINJAM` | 409 `Aset tidak tersedia` |
| 9 | Catat peminjaman untuk aset `TERSEDIA` | Loan `BERJALAN`, aset `DIPINJAM`, `pj_nama` = nama peminjam, ada audit log `CREATE_LOAN` |
| 10 | Dua pencatatan peminjaman bersamaan untuk aset yang sama | Salah satu berhasil, yang lain 409 |
| 11 | Pengembalian dengan `p_kondisi_kembali = RUSAK_RINGAN` | Loan `DIKEMBALIKAN`, aset `DALAM_PERBAIKAN`, tiket `KOREKTIF` terbuat |
| 12 | Pengembalian dengan `p_kondisi_kembali = BAIK` | Aset kembali `TERSEDIA`, `pj_nama` kosong |
| 13 | `start_maintenance` pada aset `DIPINJAM` | 409 |
| 14 | `complete_maintenance` dengan `p_hasil = GAGAL` | Aset `RUSAK` |
| 15 | `delete_asset` oleh Staf TI; `delete_asset` oleh Admin pada aset `DIPINJAM` | 403; 409 |
| 16 | Hapus kategori yang masih dipakai aset | Ditolak (`23503`), UI menampilkan pesan 409 dan menawarkan nonaktifkan |
| 17 | Lisensi dengan `seat_terpakai` lebih besar dari `jumlah_seat` | 400 |
| 18 | Aset dengan garansi 10 hari lagi | Muncul di `monitoring_warranty_expiring` |
| 19 | Jalankan `run_jobs` dua kali berturut-turut | Eksekusi kedua `notifikasi_baru` = 0 |
| 20 | Ekspor Excel `report_assets` dengan filter kategori | Berkas berisi hanya aset kategori itu dan jumlahnya sama dengan tabel pratinjau |
| 21 | Admin menonaktifkan pengguna yang sedang login | Request berikutnya ditolak, frontend memaksa logout, login ulang gagal (`Akun dinonaktifkan`) |
| 22 | Staf TI membaca `audit_logs`, dan membaca notifikasi milik pengguna lain | Larik kosong atau `42501` |
