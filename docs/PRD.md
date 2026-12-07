# PRD: Sistem Informasi Pengelolaan dan Pemantauan Aset Teknologi Informasi

Versi 2.0 | Tugas Kuliah | Status: Draft

**Dokumen terkait:** `TECH_STACK.md` (pilihan teknologi), `ARCHITECTURE.md` (arsitektur sistem), `DATABASE.md` (rancangan database, RLS, dan fungsi SQL), `API.md` (kontrak data dan RPC Supabase), `DESIGN.md` (desain antarmuka), `TASKS.md` (rincian tugas implementasi per fase), `AGENTS.md` (aturan kerja bagi AI coding agent).

## 1. Ringkasan Produk

Sistem ini adalah aplikasi berbasis web untuk mencatat, mengelola, dan memantau seluruh aset teknologi informasi (TI) di sebuah organisasi, seperti laptop, PC, server, perangkat jaringan, printer, dan lisensi software. Sistem menyediakan data aset yang terpusat, pelacakan peminjaman dan pemeliharaan, serta pemantauan kondisi dan masa pakai aset.

Aplikasi dipakai oleh **tim TI saja** (Admin dan Staf TI). Peminjam aset (karyawan atau pihak lain) tidak memiliki akun; peminjaman dicatat oleh Admin atau Staf TI atas nama peminjam.

**Nama aplikasi (usulan):** SIAT (Sistem Informasi Aset TI)

## 2. Latar Belakang dan Masalah

Banyak organisasi masih mencatat aset TI secara manual melalui spreadsheet atau buku catatan. Akibatnya:

- Data aset tidak akurat dan sulit dicari.
- Sulit mengetahui siapa yang memegang suatu aset dan di mana lokasinya.
- Jadwal pemeliharaan, garansi, dan masa berlaku lisensi sering terlewat.
- Tidak ada riwayat perbaikan yang terdokumentasi.
- Pembuatan laporan aset memakan waktu lama dan rawan kesalahan.

## 3. Tujuan Produk

1. Menyediakan database aset TI yang terpusat dan akurat.
2. Mempercepat pencarian dan pelaporan aset.
3. Meningkatkan akuntabilitas penggunaan aset melalui pencatatan peminjaman dan pengembalian.
4. Mengurangi kerusakan dan kehilangan aset lewat pemeliharaan terjadwal dan notifikasi.
5. Mendukung keputusan tim TI melalui dashboard dan laporan.

**Indikator keberhasilan (contoh):**

- Seluruh aset terdata dan memiliki kode unik.
- Waktu pencarian aset kurang dari 10 detik.
- Laporan aset dapat diekspor dalam kurang dari 1 menit.
- Notifikasi pemeliharaan dan garansi muncul sebelum jatuh tempo.

## 4. Pengguna dan Peran (Role)

Sistem hanya memiliki **dua peran**. Akun dibuat oleh Admin, tidak ada pendaftaran mandiri.

| Peran | Nilai di sistem | Deskripsi | Hak Akses Utama |
|---|---|---|---|
| Admin | `ADMIN` | Pengelola sistem | Akses penuh: kelola pengguna, hapus aset, lihat audit log, jalankan pengecekan otomatis, ditambah semua hak Staf TI |
| Staf TI / Teknisi | `STAF_TI` | Pengelola aset harian | Kelola aset, data master, lisensi, peminjaman, pemeliharaan; lihat dashboard dan laporan; terima notifikasi |

Peminjam aset **bukan pengguna sistem**: namanya, unit, dan kontaknya dicatat sebagai data pada transaksi peminjaman.

## 5. Ruang Lingkup

**Termasuk (In Scope):**

- Manajemen data aset dan kategori
- Manajemen lokasi, vendor, dan pengguna (Admin dan Staf TI)
- Pencatatan peminjaman dan pengembalian aset oleh tim TI
- Pemeliharaan dan perbaikan
- Pemantauan status, garansi, dan lisensi
- Dashboard dan laporan
- Notifikasi dan log aktivitas

**Tidak Termasuk (Out of Scope):**

- Monitoring jaringan real-time (CPU, bandwidth, uptime) secara otomatis
- Integrasi dengan sistem akuntansi atau ERP
- Aplikasi mobile native
- Akun login untuk karyawan atau peminjam, pengajuan peminjaman mandiri, dan alur persetujuan
- Peran Pimpinan/Manajer

*Catatan: jika dosen meminta "pemantauan" yang lebih teknis, fitur monitoring status perangkat (ping/heartbeat) bisa ditambahkan sebagai pengembangan lanjutan (lihat bagian 12 dan bagian Pengembangan Lanjutan di `ARCHITECTURE.md`).*

## 6. Kebutuhan Fungsional

### 6.1 Autentikasi dan Manajemen Pengguna

- FR-01: Pengguna dapat login dan logout dengan email dan password.
- FR-02: Sistem membatasi akses menu dan data berdasarkan peran (Admin dan Staf TI). Pembatasan ditegakkan di database (RLS), bukan hanya di tampilan.
- FR-03: Admin dapat menambah, mengubah, menonaktifkan, dan mereset password pengguna.
- FR-04: Pengguna dapat mengubah nama dan password sendiri.

### 6.2 Manajemen Data Master

- FR-05: Kelola kategori aset (Laptop, PC, Server, Switch, Router, Printer, Lisensi Software, dll).
- FR-06: Kelola lokasi / ruangan / departemen.
- FR-07: Kelola data vendor/supplier.

### 6.3 Manajemen Aset

- FR-08: Tambah, lihat, ubah, dan hapus (soft delete, hanya Admin) data aset.
- FR-09: Setiap aset memiliki kode aset unik (otomatis, contoh: AST-2026-0001).
- FR-10: Data aset mencakup: nama, kategori, merek, model, nomor seri, tanggal pembelian, harga, vendor, masa garansi, lokasi, kondisi, status, penanggung jawab (nama), spesifikasi, dan foto.
- FR-11: Pencarian, filter (kategori, lokasi, status, kondisi), dan pengurutan data aset.
- FR-12: Generate QR code atau label untuk setiap aset.
- FR-13: Halaman detail aset menampilkan riwayat lengkap (peminjaman, pemeliharaan, perpindahan).
- FR-14: Import data aset dari file CSV.

### 6.4 Peminjaman dan Perpindahan Aset

- FR-15: Admin atau Staf TI mencatat peminjaman aset yang berstatus Tersedia atas nama peminjam (nama, unit, kontak, keperluan).
- FR-16: Admin atau Staf TI mencatat pengembalian aset beserta kondisi aset saat dikembalikan.
- FR-17: Sistem mencatat tanggal pinjam, tanggal rencana kembali, dan tanggal kembali aktual.
- FR-18: Status aset otomatis berubah (Tersedia, Dipinjam) mengikuti transaksi.
- FR-19: Sistem menandai peminjaman yang melewati batas waktu (overdue).
- FR-20: Pencatatan perpindahan lokasi atau penanggung jawab aset.

### 6.5 Pemeliharaan dan Perbaikan

- FR-21: Admin atau Staf TI mencatat laporan kerusakan aset (tiket sederhana), termasuk nama pelapor.
- FR-22: Staf TI mencatat tindakan perbaikan, biaya, teknisi, tanggal mulai, dan tanggal selesai.
- FR-23: Penjadwalan pemeliharaan berkala (preventive maintenance).
- FR-24: Status aset otomatis menjadi "Dalam Perbaikan" selama proses berlangsung.

### 6.6 Pemantauan Aset

- FR-25: Dashboard menampilkan total aset, jumlah per status, per kategori, dan per kondisi.
- FR-26: Daftar aset dengan garansi yang akan habis (misal 30 hari ke depan).
- FR-27: Daftar lisensi software yang akan kedaluwarsa dan jumlah seat yang terpakai.
- FR-28: Daftar aset yang melewati jadwal pemeliharaan.
- FR-29: Indikator aset yang mendekati akhir masa pakai (berdasarkan umur ekonomis).
- FR-30: Grafik tren pengadaan dan biaya pemeliharaan.

### 6.7 Notifikasi

- FR-31: Notifikasi di dalam aplikasi untuk garansi, lisensi, jadwal pemeliharaan, dan peminjaman overdue (diterima Admin dan Staf TI).
- FR-32: Notifikasi email untuk kejadian penting (opsional).

### 6.8 Laporan

- FR-33: Laporan data aset, peminjaman, pemeliharaan, dan lisensi.
- FR-34: Ekspor laporan ke PDF dan Excel.
- FR-35: Filter laporan berdasarkan periode, kategori, dan lokasi.

### 6.9 Audit Log

- FR-36: Sistem mencatat aktivitas penting (siapa, kapan, apa yang diubah).
- FR-37: Admin dapat melihat dan memfilter log aktivitas.

### 6.10 Stock Opname (Opsional)

- FR-38: Pencocokan data aset dengan kondisi fisik melalui scan QR code.

## 7. Alur Pengguna Utama

**Alur peminjaman aset:**

1. Peminjam datang atau menghubungi tim TI dan meminta aset.
2. Staf TI membuka daftar aset, memilih aset yang berstatus Tersedia, lalu mengisi form **Catat Peminjaman** (nama peminjam, unit, kontak, tanggal rencana kembali, keperluan).
3. Setelah disimpan, status aset otomatis menjadi Dipinjam dan penanggung jawab aset menjadi nama peminjam.
4. Saat aset dikembalikan, Staf TI mengecek kondisi, mengisi form **Kembalikan Aset**, lalu status kembali menjadi Tersedia (atau Dalam Perbaikan bila rusak).
5. Jika melewati tanggal rencana kembali, peminjaman ditandai Terlambat dan tim TI menerima notifikasi.

**Alur pelaporan kerusakan:**

1. Pengguna aset melaporkan kerusakan kepada tim TI.
2. Staf TI mencatat laporan pada aset terkait (tiket dengan nama pelapor) dan memeriksa aset.
3. Status aset berubah menjadi Dalam Perbaikan saat perbaikan dimulai, tindakan dan biaya dicatat.
4. Setelah selesai, status kembali Tersedia atau diubah menjadi Rusak. Aset Rusak dapat dihapus oleh Admin.

## 8. Kebutuhan Non-Fungsional

| Kategori | Kebutuhan |
|---|---|
| Keamanan | Password di-hash oleh Supabase Auth (bcrypt), akses data dibatasi Row Level Security (RLS) di database, query berparameter (tanpa SQL injection), proteksi XSS (React meng-escape output), akses tabel dan kolom dibuka seminimal mungkin, sesi dengan timeout (token berumur pendek dan logout otomatis saat tidak aktif) |
| Kinerja | Halaman utama dimuat di bawah 3 detik pada koneksi normal |
| Kegunaan | Antarmuka sederhana dan konsisten, responsif untuk desktop dan mobile browser (mobile-first), mendukung mode terang dan gelap, serta mengikuti pedoman aksesibilitas WCAG 2.1 AA (detail di `DESIGN.md`) |
| Ketersediaan | Dapat diakses melalui browser modern (Chrome, Firefox, Edge) |
| Keandalan | Backup database berkala |
| Pemeliharaan | Kode terstruktur, skema database dikelola lewat migrasi, dan terdokumentasi |

## 9. Rancangan Data (Entitas Utama)

Ringkasan entitas. Kamus data lengkap, tipe kolom, index, RLS, dan skrip SQL ada di `DATABASE.md`. Nama tabel dan kolom memakai `snake_case`.

| Entitas | Atribut Utama |
|---|---|
| profiles | id (sama dengan id akun Supabase Auth), nama, email, role, is_active |
| categories | id, nama_kategori, umur_ekonomis_tahun, is_active |
| locations | id, nama_lokasi, departemen, is_active |
| vendors | id, nama, kontak, alamat, is_active |
| assets | id, kode_aset, nama, category_id, location_id, vendor_id, pj_nama, merek, model, serial_number, tgl_beli, harga, garansi_sampai, kondisi, status, spesifikasi, foto, deleted_at |
| asset_counters | tahun, terakhir (penghitung kode aset per tahun) |
| licenses | id, asset_id (opsional), nama_software, jenis, jumlah_seat, seat_terpakai, tgl_kedaluwarsa, keterangan |
| loans | id, asset_id, peminjam_nama, peminjam_unit, peminjam_kontak, tgl_pinjam, tgl_rencana_kembali, tgl_kembali, status, keperluan, catatan, kondisi_kembali, created_by, returned_by |
| maintenances | id, asset_id, reported_by, pelapor_nama, jenis, deskripsi, tindakan, teknisi, biaya, tgl_mulai, tgl_selesai, jadwal_berikutnya, hasil, status |
| asset_transfers | id, asset_id, from_location_id, to_location_id, from_pj_nama, to_pj_nama, moved_by, alasan, created_at |
| notifications | id, user_id, tipe, pesan, ref_type, ref_id, dedup_key, dibaca, created_at |
| audit_logs | id, user_id, aksi, tabel, record_id, detail, created_at |

**Relasi utama:** satu kategori memiliki banyak aset; satu lokasi memiliki banyak aset; satu aset memiliki banyak riwayat peminjaman, pemeliharaan, dan perpindahan; satu aset dapat memiliki banyak lisensi (lisensi juga boleh berdiri sendiri tanpa aset); satu aset hanya boleh memiliki satu peminjaman aktif pada satu waktu.

**Status dan kondisi aset:** status aset adalah `TERSEDIA`, `DIPINJAM`, `DALAM_PERBAIKAN`, `RUSAK`, atau `DIHAPUS`. Kondisi fisik aset adalah `BAIK`, `CUKUP`, `RUSAK_RINGAN`, atau `RUSAK_BERAT`. Status peminjaman adalah `BERJALAN`, `TERLAMBAT`, atau `DIKEMBALIKAN`.

## 10. Teknologi yang Dipilih

Aplikasi memakai **React** sebagai frontend, **Supabase** sebagai backend (database PostgreSQL, autentikasi, penyimpanan file, dan fungsi), serta **Tailwind CSS** dengan **shadcn/ui** untuk tampilan. Bahasa pemrograman adalah **JavaScript** (tanpa TypeScript). Alasan dan detail ada di `TECH_STACK.md`.

| Lapisan | Pilihan |
|---|---|
| Frontend | React + Vite, Tailwind CSS, shadcn/ui, React Router, TanStack Query, React Hook Form + Zod, Recharts, lucide-react |
| Backend (BaaS) | Supabase: PostgreSQL, Auth, Storage, Row Level Security, fungsi SQL (RPC), Edge Functions, pg_cron |
| Autentikasi | Supabase Auth (email dan password), peran disimpan di tabel `profiles` |
| Validasi | Zod di klien untuk kenyamanan; constraint, trigger, dan fungsi SQL di database sebagai penentu akhir |
| Pustaka pendukung | qrcode.react (QR code), html5-qrcode (scan), exceljs (Excel), jspdf dan jspdf-autotable (PDF), papaparse (CSV), date-fns (tanggal) |

**Alternatif jika dosen mensyaratkan stack lain:** PHP + Laravel + MySQL, atau Python + Django + PostgreSQL. Kebutuhan fungsional, rancangan data, dan alur pada dokumen ini tetap berlaku.

## 11. Rencana Pengembangan (Milestone)

| Tahap | Kegiatan |
|---|---|
| 1. Analisis | Pengumpulan kebutuhan, finalisasi PRD |
| 2. Desain | ERD, use case, wireframe/mockup UI |
| 3. Implementasi inti | Skema database dan RLS, login, master data, CRUD aset (rincian tugas di `TASKS.md`) |
| 4. Implementasi lanjutan | Peminjaman, pemeliharaan, notifikasi |
| 5. Dashboard dan laporan | Pemantauan, grafik, ekspor |
| 6. Pengujian | Uji fungsional (black box), uji hak akses database, perbaikan bug |
| 7. Dokumentasi dan presentasi | Laporan, manual pengguna, demo |

## 12. Prioritas Fitur (MoSCoW)

- **Must have:** login dan role, CRUD aset, master data, peminjaman dan pengembalian, pemeliharaan, dashboard, laporan
- **Should have:** notifikasi garansi dan lisensi, QR code, audit log, ekspor PDF/Excel
- **Could have:** import CSV, notifikasi email, stock opname
- **Won't have (versi ini):** monitoring jaringan real-time, aplikasi mobile native, integrasi ERP, akun peminjam dan alur persetujuan

## 13. Asumsi, Risiko, dan Ketergantungan

**Asumsi:** pengguna (tim TI) memiliki akses internet/intranet dan browser modern; data awal aset tersedia atau dapat diinput manual; peminjam tidak membutuhkan akun.

**Risiko dan mitigasi:**

- Cakupan terlalu luas untuk waktu tugas: kerjakan fitur Must have terlebih dahulu.
- Data awal tidak lengkap: sediakan fitur import dan data dummy.
- Keterbatasan waktu pengujian: siapkan skenario uji sejak tahap desain.
- Aturan akses (RLS) salah dikonfigurasi sehingga data terbuka atau justru terkunci: uji setiap tabel dengan akun Admin, Staf TI, dan tanpa login (lihat `API.md` bagian 16).
- Proyek Supabase gratis dapat dijeda saat lama tidak dipakai dan jadwal otomatis tidak berjalan: buka proyek sebelum demo dan sediakan tombol pengecekan manual.

## 14. Kriteria Penerimaan

- Semua fitur Must have berjalan sesuai alur tanpa error kritis.
- Hak akses tiap peran berfungsi dengan benar, termasuk penolakan akses oleh database.
- Status aset berubah otomatis sesuai transaksi.
- Dashboard menampilkan data yang sesuai dengan database.
- Laporan dapat diekspor dan isinya akurat.
