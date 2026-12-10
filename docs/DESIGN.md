# DESIGN.md — SIAT (Sistem Informasi Aset TI)

Dokumentasi desain antarmuka web **SIAT (Sistem Informasi Pengelolaan dan Pemantauan Aset Teknologi Informasi)**.

- **Versi:** 4.1
- **Stack UI:** React + Vite (JavaScript) + Tailwind CSS + shadcn/ui + TanStack Query. Backend: Supabase (lihat `TECH_STACK.md`)
- **Pendekatan:** Mobile-first, bahasa Indonesia, enterprise yang bersih, **mendukung mode terang dan gelap**
- **Pengguna:** Admin dan Staf TI (sesuai `PRD.md` bagian 4). Peminjam aset tidak memakai aplikasi
- **Cakupan aset:** perangkat keras (laptop, PC, monitor, printer), perangkat jaringan, server, periferal, **dan lisensi software** (FR-27)

> **Dokumen terkait:** `PRD.md` (kebutuhan), `TECH_STACK.md` (teknologi), `ARCHITECTURE.md` (arsitektur dan peta halaman), `DATABASE.md` (skema dan enum), `API.md` (kontrak data), `TASKS.md` (urutan pengerjaan), `AGENTS.md` (aturan kerja agen). Dokumen ini fokus pada **antarmuka dan pengalaman pengguna**. Nama status, enum, rute, operasi data, dan hak akses mengikuti dokumen-dokumen tersebut.
>
> Semua rasio kontras dihitung dengan rumus WCAG 2.1. Target: teks ≥ 4,5:1; komponen UI, batas input, dan objek grafis ≥ 3:1.

---

## 1. Filosofi dan Prinsip Desain

SIAT memakai pendekatan **Enterprise Productivity and Clarity**: informasi padat tetapi tidak membuat kewalahan, dapat dipakai di meja kerja maupun di lapangan (gudang, ruang server).

1. **Mobile-first, bukan mobile-menyusul.** Desain dimulai dari layar 360px. Desktop adalah perluasan.
2. **Status-driven.** Status dan kondisi aset adalah informasi inti dan harus terbaca **tanpa bergantung pada warna**.
3. **Satu aksi utama per layar.** Satu tombol primer, sisanya sekunder atau tersier.
4. **Aman dari salah sentuh.** Target ≥ 44px, jarak ≥ 8px, aksi destruktif selalu dikonfirmasi.
5. **Tahan sinyal buruk.** Setiap layar punya state offline: data terakhir tetap tampil dan aksi tulis dinonaktifkan dengan alasan yang jelas.
6. **Hak akses terlihat dalam UI.** Pengguna hanya melihat menu dan aksi yang boleh mereka lakukan. Penegakan sesungguhnya ada di database.
7. **Terang dan gelap setara.** Mode gelap adalah tema kelas satu, diuji kontrasnya sendiri, bukan inversi warna.
8. **Jejak yang dapat diaudit.** Aksi penting tercatat di audit log (FR-36) dan bisa ditelusuri Admin.

---

## 2. Tech Stack dan Konvensi Implementasi

| Lapisan | Pilihan | Catatan |
|---|---|---|
| UI | React + Vite (template JavaScript) | Komponen fungsional dan hooks |
| Styling | **Tailwind CSS v4** | Utility class, mobile-first. Token lewat CSS variable di `src/index.css` |
| Komponen | **shadcn/ui** (varian JavaScript) | Kode komponen ada di `src/components/ui/` dan boleh diubah. Berbasis Radix: fokus, `Esc`, dan ARIA sudah ditangani |
| Ikon | **lucide-react** | Ukuran baku 14/16/20/24px (`size-4`, `size-5`, `size-6`). **Dilarang emoji sebagai ikon UI.** |
| Data | `supabase-js` + TanStack Query | Cache, retry, refetch. Kontrak di `API.md` |
| Grafik | Recharts lewat komponen `chart` shadcn | Wajib ada alternatif tabel (bagian 7.9) |
| Form | React Hook Form + Zod + komponen `form` shadcn | Validasi inline dan pesan error bahasa Indonesia. Database tetap penentu akhir |
| Toast | Sonner (`sonner` shadcn) | |
| Router | React Router | Deep link ke detail aset dan hasil pindai QR |
| QR | `qrcode.react` (buat), `html5-qrcode` (pindai) | Bagian 7.13 |
| Tanggal | date-fns (locale `id`) | Format bagian 14. `Calendar` shadcn memakainya juga |
| Font | Inter variable (self-host via `@fontsource-variable/inter`) | `font-display: swap`, fallback sistem |
| PDF dan Excel | Dibuat di browser dari data RPC (jspdf dan exceljs) | Hanya dimuat di halaman Laporan |

**Aturan implementasi**

- Dilarang hex mentah di komponen. Pakai kelas token (`bg-card`, `text-ink-secondary`, `border-input`) atau `var(--nama)` untuk CSS kustom.
- Dilarang menulis percabangan warna per tema di komponen (`dark:bg-slate-900` dan sejenisnya). Token otomatis berganti saat kelas `dark` aktif.
- Mobile-first: kelas tanpa prefiks untuk mobile, lalu `sm:` (≥ 640px) dan `lg:` (≥ 1024px). Breakpoint ini sama dengan tabel di bagian 7.1.
- Hook `useBreakpoint` kustom (bagian 7.1) dipakai untuk memilih tabel atau kartu, bukan duplikasi markup yang disembunyikan CSS.
- Dilarang `user-scalable=no`.
- Reservasi ruang untuk gambar, chart, dan skeleton agar tidak ada layout shift (CLS < 0,1).
- Setelah `shadcn add`, **selaraskan** komponen dengan dokumen ini: tinggi kontrol (`h-10`, dan `pointer-coarse:h-11` untuk 44px pada layar sentuh), gaya fokus (cincin penuh `ring-2 ring-ring ring-offset-2`, bukan `ring-ring/50` yang transparan), dan font input 16px di mobile (`text-base sm:text-sm`).
- Utility class panjang dirapikan dengan `cn()` (`lib/utils.js`) dan plugin `prettier-plugin-tailwindcss`.

---

## 3. Warna dan Design Tokens

Nilai terang dan gelap ditampilkan berdampingan. Nilai kontras berlaku untuk pasangan warna yang sama.

### 3.1 Brand dan Navigasi

| Token | Terang | Gelap | Kegunaan |
|---|---|---|---|
| `primary` | `#0052cc` | `#2563eb` | Tombol primer, indikator aktif. Teks putih di atasnya: **6,82:1** (terang), **5,17:1** (gelap) |
| `primary-hover` | `#0043a8` | `#1d4ed8` | Hover |
| `primary-pressed` | `#003585` | `#1e40af` | Ditekan |
| `primary-light` | `#ebf2ff` | `#172554` | Latar badge atau kartu bertema primer |
| `link` | `#0052cc` | `#7aa7ff` | Teks tautan dan aksi tersier. Gelap: **7,27:1** di kartu |
| `navy` | `#0f172a` | `#070c18` | Sidebar, bottom nav. Putih di atasnya 17,85:1 |
| `navy-text` | `#cbd5e1` | `#cbd5e1` | Menu tidak aktif (12,02:1 / 13,16:1) |
| `navy-muted` | `#94a3b8` | `#94a3b8` | Label seksi sidebar (6,96:1 / 7,62:1) |
| `navy-active` | `#0052cc` | `#2563eb` | Item menu aktif, teks putih 6,82:1 / 5,17:1 |

### 3.2 Permukaan dan Batas

| Token | Terang | Gelap | Kegunaan |
|---|---|---|---|
| `surface` | `#f8fafc` | `#0b1120` | Latar halaman |
| `surface-card` | `#ffffff` | `#111a2e` | Kartu, tabel |
| `surface-raised` | `#ffffff` | `#162038` | Dialog, popover, drawer (di mode gelap lebih terang = lebih "tinggi") |
| `surface-muted` | `#f1f5f9` | `#1a2540` | Header tabel, hover baris, skeleton |
| `overlay` | `rgb(15 23 42 / 0.5)` | `rgb(0 0 0 / 0.6)` | Latar dialog atau drawer |
| `line-subtle` | `#e2e8f0` | `#25314a` | Pemisah **dekoratif** (kartu, baris). Bukan batas input |
| `line-input` | `#7c8ba1` | `#6b7b95` | Batas input, select, checkbox. Terang: **3,46:1** (putih), 3,31:1 (`surface`). Gelap: **4,04:1** (kartu), 3,54:1 (`surface-muted`) |
| `focus` | `#0052cc` | `#93c5fd` | Cincin fokus (6,82:1 / 9,62:1) |
| `focus-on-navy` | `#93c5fd` | `#93c5fd` | Cincin fokus di sidebar atau bottom nav (9,90:1) |

### 3.3 Teks

| Token | Terang | Gelap | Kegunaan | Kontras (terang / gelap di kartu) |
|---|---|---|---|---|
| `ink` | `#0f172a` | `#f1f5f9` | Judul, angka metrik | 17,85 / 15,83 |
| `ink-body` | `#1e293b` | `#e2e8f0` | Isi tabel, paragraf | 14,63 / 14,07 |
| `ink-secondary` | `#475569` | `#cbd5e1` | Subjudul, label form | 7,58 / 11,68 |
| `ink-muted` | `#5b6b80` | `#9aa8bd` | Placeholder, metadata | **5,44 / 7,19** |
| `ink-disabled` | `#94a3b8` | `#64748b` | Hanya elemen **nonaktif** (dikecualikan WCAG) | — |
| `ink-inverse` | `#ffffff` | `#ffffff` | Teks di atas `primary` atau `danger` | — |

### 3.4 Semantik Tindakan

| Token | Terang | Gelap | Kegunaan |
|---|---|---|---|
| `danger` | `#b91c1c` | `#dc2626` | Tombol bahaya (teks putih 6,47 / 4,83) |
| `danger-hover` | `#991b1b` | `#b91c1c` | Hover |
| `danger-text` | `#b91c1c` | `#fca5a5` | Pesan error dan teks bahaya (6,47 di putih / 9,14 di kartu gelap) |
| `success-text` | `#166534` | `#86efac` | Pesan sukses |
| `warning-text` | `#854d0e` | `#fde047` | Peringatan |

### 3.5 Badge Status dan Kondisi (warna + ikon + label, wajib ketiganya)

Satu pasangan warna dapat dipakai beberapa status. Sumber label dan nilai adalah enum di `DATABASE.md` bagian 3.

**Status aset (`asset_status`)**

| Nilai | Label UI | Ikon (lucide) | Pasangan warna |
|---|---|---|---|
| `TERSEDIA` | Tersedia | `CircleCheck` | tersedia |
| `DIPINJAM` | Dipinjam | `User` | dipinjam |
| `DALAM_PERBAIKAN` | Dalam Perbaikan | `Wrench` | perbaikan |
| `RUSAK` | Rusak | `CircleX` | rusak |
| `DIHAPUS` | Dihapus | `Archive` | dihapus |

**Status peminjaman (`loan_status`)**

| Nilai | Label UI | Ikon (lucide) | Pasangan warna |
|---|---|---|---|
| `BERJALAN` | Berjalan | `ArrowRightLeft` | dipinjam |
| `TERLAMBAT` | Terlambat | `TriangleAlert` | terlambat |
| `DIKEMBALIKAN` | Dikembalikan | `Undo2` | tersedia |

**Status pemeliharaan (`maintenance_status`)**

| Nilai | Label UI | Ikon (lucide) | Pasangan warna |
|---|---|---|---|
| `DIJADWALKAN` | Dijadwalkan | `CalendarClock` | menunggu |
| `DILAPORKAN` | Dilaporkan | `CircleAlert` | perhatian |
| `PROSES` | Diproses | `RefreshCw` | perbaikan |
| `SELESAI` | Selesai | `CircleCheck` | tersedia |
| `DIBATALKAN` | Dibatalkan | `CircleMinus` | dihapus |

**Kondisi aset (`asset_condition`)**

| Nilai | Label UI | Ikon (lucide) | Pasangan warna |
|---|---|---|---|
| `BAIK` | Baik | `CircleCheck` | tersedia |
| `CUKUP` | Cukup | `Info` | perbaikan |
| `RUSAK_RINGAN` | Rusak Ringan | `CircleAlert` | perhatian |
| `RUSAK_BERAT` | Rusak Berat | `CircleX` | rusak |

**Pasangan warna (latar / teks) dan kontrasnya**

| Pasangan | Terang bg / fg | Kontras | Gelap bg / fg | Kontras |
|---|---|---|---|---|
| tersedia | `#dcfce7` / `#166534` | 6,49 | `#052e16` / `#86efac` | 10,62 |
| dipinjam | `#e0e7ff` / `#3730a3` | 8,06 | `#1e1b4b` / `#c7d2fe` | 10,72 |
| menunggu | `#e2e8f0` / `#334155` | 8,40 | `#1e293b` / `#cbd5e1` | 9,85 |
| perbaikan | `#fef9c3` / `#854d0e` | 6,38 | `#422006` / `#fde047` | 11,06 |
| terlambat | `#fee2e2` / `#991b1b` | 6,80 | `#450a0a` / `#fca5a5` | 8,51 |
| rusak | `#ffe4e6` / `#9f1239` | 6,68 | `#4c0519` / `#fda4af` | 8,27 |
| perhatian | `#ffedd5` / `#9a3412` | 6,38 | `#431407` / `#fdba74` | 9,28 |
| dihapus | `#f1f5f9` / `#475569` | 7,0+ | `#1e293b` / `#94a3b8` | 5,71 |

**Aturan status**

- Badge **selalu** berisi ikon SVG dan label teks. Warna hanya penguat.
- Label **tidak boleh dipotong** (`whitespace-nowrap`). Di ruang sempit pakai label pendek.
- **Terlambat:** di database status `TERLAMBAT` diisi job harian `markOverdueLoans` (00.10 WIB). Agar tidak ada jeda tampilan, UI juga menampilkan badge Terlambat untuk peminjaman `BERJALAN` yang `tgl_rencana_kembali`-nya sudah lewat dari hari ini (WIB).
- Badge bersifat **statis** (tanpa hover atau cursor pointer) agar tidak tertukar dengan tombol.

### 3.6 Indikator Masa Pakai (FR-29)

Nilai dihitung dari umur aset dibagi umur ekonomis kategori: di frontend lewat `hitungUmur()` (`API.md` 5.1) dan di database lewat `monitoring_end_of_life` (`API.md` 9.5), dengan rumus yang sama.

| Level | Rentang | Ikon | Pasangan warna |
|---|---|---|---|
| Aman | di bawah 70% | `CircleCheck` | tersedia |
| Perhatian | 70% sampai 89% | `Info` | perbaikan |
| Mendekati akhir masa pakai | 90% sampai 99% | `CircleAlert` | perhatian |
| Melewati masa pakai | 100% atau lebih | `TriangleAlert` | terlambat |

Selalu tampilkan **angka persen, label, dan ikon**, contoh: "98% · Mendekati akhir". Ambang 90% sama dengan nilai default `p_threshold` pada `monitoring_end_of_life`.

### 3.7 Warna Chart (tahan buta warna)

| Seri | Terang | Kontras di putih | Gelap | Kontras di `surface-card` gelap |
|---|---|---|---|---|
| 1 | `#0052cc` | 6,82 | `#60a5fa` | 6,82 |
| 2 | `#b45309` | 5,02 | `#fbbf24` | 10,39 |
| 3 | `#15803d` | 5,02 | `#4ade80` | 9,95 |
| 4 | `#4f46e5` | 6,29 | `#a5b4fc` | 8,70 |
| 5 | `#b91c1c` | 6,47 | `#f87171` | 6,27 |
| 6 | `#64748b` | 4,76 | `#94a3b8` | 6,76 |

Setiap seri **juga** dibedakan oleh pola, penanda, atau label langsung (bagian 7.9).

### 3.8 Implementasi Token

Token ditulis sekali di **`src/index.css`**. Nama variabel shadcn (`--background`, `--primary`, `--border`, `--input`, `--ring`, dst) dipetakan ke nilai token di atas, sehingga semua komponen shadcn otomatis memakai warna SIAT. Token kustom (status, navy, ink, chart) ditambahkan di samping.

```css
@import "tailwindcss";
@import "tw-animate-css";
@custom-variant dark (&:is(.dark *));

:root {
  color-scheme: light;
  --radius: 0.5rem;

  /* Nama variabel shadcn dipetakan ke token SIAT */
  --background: #f8fafc;          /* surface */
  --foreground: #1e293b;          /* ink-body */
  --card: #ffffff;                /* surface-card */
  --card-foreground: #1e293b;
  --popover: #ffffff;             /* surface-raised */
  --popover-foreground: #1e293b;
  --primary: #0052cc;
  --primary-foreground: #ffffff;
  --secondary: #f1f5f9;           /* surface-muted */
  --secondary-foreground: #1e293b;
  --muted: #f1f5f9;
  --muted-foreground: #5b6b80;    /* ink-muted */
  --accent: #f1f5f9;
  --accent-foreground: #0f172a;
  --destructive: #b91c1c;         /* danger */
  --destructive-foreground: #ffffff;
  --border: #e2e8f0;              /* line-subtle */
  --input: #7c8ba1;               /* line-input (batas input 3:1) */
  --ring: #0052cc;                /* focus */

  /* Token kustom */
  --surface-raised: #ffffff;  --surface-muted: #f1f5f9;
  --focus-on-navy: #93c5fd;
  --navy: #0f172a;  --navy-text: #cbd5e1;  --navy-muted: #94a3b8;  --navy-active: #0052cc;
  --primary-light: #ebf2ff;  --link: #0052cc;
  --ink: #0f172a;  --ink-secondary: #475569;
  --danger-text: #b91c1c;  --success-text: #166534;  --warning-text: #854d0e;

  --st-tersedia-bg: #dcfce7;   --st-tersedia-fg: #166534;
  --st-dipinjam-bg: #e0e7ff;   --st-dipinjam-fg: #3730a3;
  --st-menunggu-bg: #e2e8f0;   --st-menunggu-fg: #334155;
  --st-perbaikan-bg: #fef9c3;  --st-perbaikan-fg: #854d0e;
  --st-terlambat-bg: #fee2e2;  --st-terlambat-fg: #991b1b;
  --st-rusak-bg: #ffe4e6;      --st-rusak-fg: #9f1239;
  --st-perhatian-bg: #ffedd5;  --st-perhatian-fg: #9a3412;
  --st-dihapus-bg: #f1f5f9;    --st-dihapus-fg: #475569;

  --chart-1: #0052cc; --chart-2: #b45309; --chart-3: #15803d;
  --chart-4: #4f46e5; --chart-5: #b91c1c; --chart-6: #64748b;
}

.dark {
  color-scheme: dark;
  --background: #0b1120;
  --foreground: #e2e8f0;
  --card: #111a2e;
  --card-foreground: #e2e8f0;
  --popover: #162038;
  --popover-foreground: #e2e8f0;
  --primary: #2563eb;
  --primary-foreground: #ffffff;
  --secondary: #1a2540;
  --secondary-foreground: #e2e8f0;
  --muted: #1a2540;
  --muted-foreground: #9aa8bd;
  --accent: #1a2540;
  --accent-foreground: #f1f5f9;
  --destructive: #dc2626;
  --destructive-foreground: #ffffff;
  --border: #25314a;
  --input: #6b7b95;
  --ring: #93c5fd;

  --surface-raised: #162038;  --surface-muted: #1a2540;
  --navy: #070c18;  --navy-active: #2563eb;
  --primary-light: #172554;  --link: #7aa7ff;
  --ink: #f1f5f9;  --ink-secondary: #cbd5e1;
  --danger-text: #fca5a5;  --success-text: #86efac;  --warning-text: #fde047;

  --st-tersedia-bg: #052e16;   --st-tersedia-fg: #86efac;
  --st-dipinjam-bg: #1e1b4b;   --st-dipinjam-fg: #c7d2fe;
  --st-menunggu-bg: #1e293b;   --st-menunggu-fg: #cbd5e1;
  --st-perbaikan-bg: #422006;  --st-perbaikan-fg: #fde047;
  --st-terlambat-bg: #450a0a;  --st-terlambat-fg: #fca5a5;
  --st-rusak-bg: #4c0519;      --st-rusak-fg: #fda4af;
  --st-perhatian-bg: #431407;  --st-perhatian-fg: #fdba74;
  --st-dihapus-bg: #1e293b;    --st-dihapus-fg: #94a3b8;

  --chart-1: #60a5fa; --chart-2: #fbbf24; --chart-3: #4ade80;
  --chart-4: #a5b4fc; --chart-5: #f87171; --chart-6: #94a3b8;
}

/* Daftarkan variabel sebagai warna Tailwind (bg-card, text-ink, bg-st-tersedia-bg, dst) */
@theme inline {
  --font-sans: 'Inter Variable', Inter, system-ui, -apple-system, sans-serif;
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);

  --color-background: var(--background);   --color-foreground: var(--foreground);
  --color-card: var(--card);               --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);         --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);         --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);     --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);             --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);           --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive); --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);           --color-input: var(--input);   --color-ring: var(--ring);

  --color-surface-raised: var(--surface-raised);  --color-surface-muted: var(--surface-muted);
  --color-navy: var(--navy);  --color-navy-text: var(--navy-text);
  --color-navy-muted: var(--navy-muted);  --color-navy-active: var(--navy-active);
  --color-primary-light: var(--primary-light);  --color-link: var(--link);
  --color-ink: var(--ink);  --color-ink-secondary: var(--ink-secondary);
  --color-danger-text: var(--danger-text);  --color-success-text: var(--success-text);
  --color-warning-text: var(--warning-text);

  --color-st-tersedia-bg: var(--st-tersedia-bg);   --color-st-tersedia-fg: var(--st-tersedia-fg);
  --color-st-dipinjam-bg: var(--st-dipinjam-bg);   --color-st-dipinjam-fg: var(--st-dipinjam-fg);
  --color-st-menunggu-bg: var(--st-menunggu-bg);   --color-st-menunggu-fg: var(--st-menunggu-fg);
  --color-st-perbaikan-bg: var(--st-perbaikan-bg); --color-st-perbaikan-fg: var(--st-perbaikan-fg);
  --color-st-terlambat-bg: var(--st-terlambat-bg); --color-st-terlambat-fg: var(--st-terlambat-fg);
  --color-st-rusak-bg: var(--st-rusak-bg);         --color-st-rusak-fg: var(--st-rusak-fg);
  --color-st-perhatian-bg: var(--st-perhatian-bg); --color-st-perhatian-fg: var(--st-perhatian-fg);
  --color-st-dihapus-bg: var(--st-dihapus-bg);     --color-st-dihapus-fg: var(--st-dihapus-fg);

  --color-chart-1: var(--chart-1);  --color-chart-2: var(--chart-2);  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);  --color-chart-5: var(--chart-5);  --color-chart-6: var(--chart-6);
}

@layer base {
  * { @apply border-border; }
  body { @apply bg-background text-foreground font-sans antialiased; }
  html { scroll-padding-top: 4.5rem; }

  /* Cincin fokus penuh (bukan transparan) agar lolos kontras 3:1 */
  :focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
  .app-sider :focus-visible, .bottom-nav :focus-visible { outline-color: var(--focus-on-navy); }
}

@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

Input mobile berukuran 16px lewat kelas komponen (`text-base sm:text-sm`) agar iOS tidak memperbesar halaman saat fokus.

**Skrip anti-kedip** (letakkan di `<head>` `index.html`, sebelum CSS dimuat):

```html
<meta name="color-scheme" content="light dark" />
<meta name="theme-color" content="#f8fafc" />
<script>
  (function () {
    try {
      var t = localStorage.getItem("siat-tema") || "sistem";
      var gelap = t === "gelap" || (t === "sistem" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", gelap);
    } catch (e) {}
  })();
</script>
```

---

## 4. Tema Terang dan Gelap

### 4.1 Perilaku

- Tiga pilihan: **Terang, Gelap, Ikuti sistem** (default: Ikuti sistem).
- Pengalih cepat di header (ikon `Sun` untuk terang, `Moon` untuk gelap, `Monitor` untuk sistem; `aria-label="Ganti tema"`; membuka `DropdownMenu` pilihan). Pengaturan lengkap di halaman **Profil**.
- Pilihan disimpan di `localStorage` (`siat-tema`). Tidak disinkronkan ke server karena tidak ada kolom tema pada `DATABASE.md`.
- Saat mode "Ikuti sistem", dengarkan `matchMedia('(prefers-color-scheme: dark)')` lalu perbarui kelas `dark` pada `<html>` dan `<meta name="theme-color">` secara langsung.
- Transisi antar tema ≤ 150ms hanya pada `background-color` dan `color`; dimatikan saat reduced motion.

**`src/context/ThemeContext.jsx`**

```jsx
import { createContext, useContext, useEffect, useState } from 'react';

const ThemeCtx = createContext(null);
export const useTema = () => useContext(ThemeCtx);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem('siat-tema') || 'sistem');
  const [sistemGelap, setSistemGelap] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSistemGelap(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const gelap = mode === 'gelap' || (mode === 'sistem' && sistemGelap);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', gelap);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', gelap ? '#0b1120' : '#f8fafc');
  }, [gelap]);

  const pilih = (m) => {
    localStorage.setItem('siat-tema', m);
    setMode(m);
  };

  return <ThemeCtx.Provider value={{ mode, pilih, gelap }}>{children}</ThemeCtx.Provider>;
}
```

Komponen `Toaster` (Sonner) membaca `gelap` dari konteks ini untuk prop `theme`.

### 4.2 Aturan Desain Mode Gelap

1. **Bukan inversi.** Pakai token gelap di bagian 3; jangan `filter: invert`.
2. **Hindari hitam murni dan putih murni** untuk latar atau teks besar (pakai `background` dan `ink`).
3. **Elevasi = permukaan lebih terang**, bukan bayangan. Urutan: `background`, `card`, `surface-raised`. Bayangan dipertahankan sangat halus dan dilengkapi border `border`.
4. **Warna jenuh diturunkan** pada latar luas; status memakai latar gelap dan teks terang (bagian 3.5).
5. **Teks tautan dan aksi tersier** memakai `link` (lebih terang di mode gelap), bukan `primary`.
6. **Tombol primer** tetap berlatar biru (`#2563eb`) dengan teks putih (5,17:1).
7. **Komponen native** (scrollbar, date picker native, select native) mengikuti `color-scheme`.
8. **Selalu terang apa pun temanya:** label QR cetak, pratinjau cetak laporan, dan area foto aset (foto tidak diubah). Kontainer-nya diberi bingkai agar tidak "bocor" terang di UI gelap.
9. **Logo:** sediakan varian untuk latar gelap.
10. **Chart** memakai variabel `--chart-n` (otomatis berganti), grid `border`, label `muted-foreground`.
11. **Pengujian:** kontras, fokus, dan state diuji **di kedua tema** (checklist bagian 17).

---

## 5. Tipografi

Font: **Inter**, fallback `system-ui, -apple-system, sans-serif`. Angka tabel, kode aset, dan metrik memakai `tabular-nums`.

| Peran | Mobile (<1024px) | Desktop (≥1024px) | Bobot | Line-height | Kelas Tailwind |
|---|---|---|---|---|---|
| Judul halaman | 20px | 24px | 700 | 1,25 | `text-xl lg:text-2xl font-bold leading-tight` |
| Judul seksi | 16px | 18px | 600 | 1,3 | `text-base lg:text-lg font-semibold` |
| Nilai metrik | 28px | 32px | 700, letter-spacing `-0.02em` | 1,1 | `text-[28px] lg:text-[32px] font-bold tracking-tight tabular-nums leading-none` |
| Isi | **16px** | 14px | 400 | 1,5 | `text-base lg:text-sm` |
| Baris data tabel | — | 14px | 400 atau 500 | 1,4 | `text-sm` |
| Label form | 14px | 14px | 500 | 1,4 | `text-sm font-medium` (komponen `Label`) |
| Header tabel | — | 12px | 600, letter-spacing `0.04em` | 1,3 | `text-xs font-semibold tracking-wide` |
| Badge dan caption | **12px (minimum)** | 12px | 500 | 1,2 | `text-xs font-medium` |

**Aturan**

- Tidak ada teks isi di bawah **12px**.
- Input mobile **16px** agar iOS tidak memperbesar halaman saat fokus.
- Hindari huruf kapital penuh untuk label berbahasa Indonesia yang panjang.
- Teks bisa diperbesar sampai 200% tanpa kehilangan fungsi (Tailwind memakai `rem`).

---

## 6. Spasi, Radius, Elevasi, Gerak

### 6.1 Skala Spasi (basis 4px)

`4 · 8 · 12 · 16 · 24 · 32 · 48` (kelas `1 · 2 · 3 · 4 · 6 · 8 · 12`)

| Konteks | Mobile | Tablet | Desktop | Kelas |
|---|---|---|---|---|
| Padding konten halaman | 16px | 24px | 32px | `p-4 sm:p-6 lg:p-8` |
| Padding kartu | 16px | 20px | 20px sampai 24px | `p-4 sm:p-5 lg:p-6` |
| Jarak antar kartu | 12px | 16px | 16px sampai 24px | `gap-3 sm:gap-4 lg:gap-6` |
| Padding sel tabel | — | — | 12px 16px | `px-4 py-3` |
| Jarak minimum antar target sentuh | 8px | 8px | 8px | `gap-2` |

### 6.2 Radius

8px (`rounded-lg`): tombol, input, chip · 12px (`rounded-xl`): kartu, tabel · penuh (`rounded-full`): badge, avatar · drawer bawah: sudut atas 16px.

### 6.3 Elevasi

Kartu: `0 1px 2px rgb(15 23 42 / 0.06)` · dropdown dan popover: `0 4px 12px -2px rgb(15 23 42 / 0.15)` · drawer bawah dan dialog: `0 -8px 24px -4px rgb(15 23 42 / 0.2)`. Di mode gelap, elevasi dibangun lewat `surface-raised` dan border, bukan bayangan (bagian 4.2).

### 6.4 Gerak

- Durasi: **150ms** (hover, fokus), **200ms** (dropdown, toast), **250 sampai 300ms** (drawer atau dialog masuk), keluar lebih cepat dari masuk.
- Animasikan hanya `transform` dan `opacity`, bukan `width` atau `height`.
- Hormati `prefers-reduced-motion` (aturan global di `index.css`).

### 6.5 Z-index

Komponen shadcn (dialog, sheet, drawer, popover, dropdown) memakai `z-50`, toast Sonner berada di atasnya. Elemen kustom harus berada **di bawah** `z-50`:

`header sticky z-30 · bottom nav z-40 · FAB z-40 · overlay komponen shadcn z-50 ke atas`

---

## 7. Layout, Navigasi, dan Komponen

### 7.1 Breakpoint (Mobile-First)

| Nama | Lebar | Prefiks Tailwind | Navigasi | Daftar data | Konten |
|---|---|---|---|---|---|
| Mobile | `< 640px` | (tanpa) | **Bottom nav** (maks. 5) dan header ringkas | **Kartu** 1 kolom | padding 16px |
| Tablet | `640 sampai 1023px` | `sm:` | **Rail ikon 72px** atau bottom nav | Kartu 2 kolom | padding 24px |
| Desktop | `≥ 1024px` | `lg:` | **Sidebar 256px** persisten | **Tabel** penuh | padding 32px, lebar maks. 1440px |

Viewport: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. Gunakan `env(safe-area-inset-bottom)` pada bottom nav dan FAB. Tidak boleh ada scroll horizontal pada `body`.

**`src/hooks/useBreakpoint.js`**

```js
import { useEffect, useState } from 'react';

const hitung = () => {
  const w = window.innerWidth;
  return w >= 1024 ? 'desktop' : w >= 640 ? 'tablet' : 'mobile';
};

export function useBreakpoint() {
  const [bp, setBp] = useState(hitung);
  useEffect(() => {
    const onResize = () => setBp(hitung());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return { bp, isMobile: bp === 'mobile', isTablet: bp === 'tablet', isDesktop: bp === 'desktop' };
}
```

### 7.2 App Shell

**Desktop (≥1024px)**

- Sidebar kiri 256px (`bg-navy`, kelas `app-sider`): logo dan wordmark **"SIAT"** (subjudul kecil "Aset TI"), grup menu, profil di bawah. Dibuat sendiri dengan `nav`, `NavLink`, dan ikon lucide.
- Header 64px (`sticky top-0 z-30`): pencarian global (cari kode aset, nomor seri, nama aset lewat `assets` dengan `search`), pengalih tema, **notifikasi** (badge angka dari `meta.unread`), profil dan peran aktif.

**Mobile (<640px)**

- Header 56px: judul halaman atau logo, ikon cari (layar pencarian penuh), pengalih tema, notifikasi, avatar.
- **Bottom nav 64px** dengan safe-area: item aktif memakai **ikon, label, dan indikator garis atas**, bukan warna saja.
- Aksi utama halaman menjadi **FAB 56px** di kanan bawah (di atas bottom nav) atau tombol sticky penuh lebar pada form.

**`BottomNav.jsx` (kerangka)**

```jsx
import { NavLink } from 'react-router-dom';

export function BottomNav({ items }) {
  return (
    <nav aria-label="Navigasi utama"
         className="bottom-nav fixed inset-x-0 bottom-0 z-40 bg-navy pb-[env(safe-area-inset-bottom)]">
      <ul className="flex h-16">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink to={to} end={to === '/'}
              className={({ isActive }) =>
                `flex h-full min-h-11 flex-col items-center justify-center gap-1 border-t-2 text-xs ${
                  isActive ? 'border-navy-active text-white' : 'border-transparent text-navy-text'}`}>
              <Icon aria-hidden="true" className="size-5" />
              <span>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

`NavLink` otomatis memberi `aria-current="page"` pada item aktif.

### 7.3 Navigasi per Peran

| Peran | Bottom nav mobile (maks. 5) | Menu "Lainnya" |
|---|---|---|
| **Admin** | Dashboard · Aset · Peminjaman · Pemeliharaan · Lainnya | Lisensi, Data Master, Laporan, Pengguna, Audit Log, Pindai QR, Notifikasi, Profil |
| **Staf TI** | Dashboard · Aset · Peminjaman · Pemeliharaan · Lainnya | Lisensi, Data Master, Laporan, Pindai QR, Notifikasi, Profil |

Tombol **Pindai QR** juga tersedia di header halaman Aset.

**Sidebar desktop** dikelompokkan:

| Grup | Menu |
|---|---|
| Utama | Dashboard |
| Aset | Data Aset, Lisensi, Pindai QR |
| Operasional | Peminjaman, Pemeliharaan |
| Laporan | Laporan |
| Administrasi | Data Master, Pengguna (Admin), Audit Log (Admin) |

Menu yang tidak diizinkan **disembunyikan**. Otorisasi sesungguhnya ditegakkan di database (RLS dan fungsi), bukan hanya di UI.

### 7.4 Pola Daftar Data

**Mobile dan tablet: kartu aset**

```
┌──────────────────────────────────────┐
│ AST-2026-0142              [⋯] 44px  │
│ Laptop Dell Latitude 5440            │
│ [✓ Tersedia]   Gudang TI             │
│ SN: 8H2KQ93                          │
└──────────────────────────────────────┘
```

- Seluruh kartu adalah tautan ke detail (tinggi ≥ 44px).
- Aksi sekunder (Ubah, Pindahkan, Cetak QR, Catat Peminjaman, Hapus) di balik **⋯** 44×44px yang membuka drawer bawah.
- Maksimal 4 baris info; sisanya di halaman detail.

**Desktop: tabel**

- Komponen `Table` shadcn (tanpa TanStack Table; pengurutan dan paginasi dilakukan di server).
- Kolom daftar aset: Kode Aset (tautan) · Nama · Kategori · Lokasi · Status · Kondisi · Penanggung Jawab · Masa Pakai · Aksi.
- Header sticky, baris hover `bg-surface-muted`. Aksi (Lihat, Ubah, Cetak QR) berupa tombol ikon dengan `Tooltip` dan `aria-label`; area minimum 36px di desktop, **44px di perangkat sentuh**.
- Paginasi server-side (`page`, `limit` 10/25/50/100) dengan komponen `Pagination`, bukan scroll tak terbatas. Pengurutan memakai `sort_by` dan `order` sesuai `API.md`.
- Implementasi: satu sumber data, dua presentasi.

```jsx
const { isDesktop } = useBreakpoint();
return isDesktop
  ? <AssetTable data={data} sort={sort} onSort={setSort} />
  : <ul className="grid gap-3 sm:grid-cols-2">{data.map((a) => <AssetCard key={a.id} aset={a} />)}</ul>;
```

### 7.5 Filter dan Pencarian

- **Mobile:** tombol "Filter (2)" membuka **drawer bawah** (Kategori, Status, Kondisi, Lokasi) dengan tombol sticky "Terapkan" dan "Reset". Filter aktif tampil sebagai chip yang bisa dihapus (target 44px).
- **Desktop:** baris filter inline dengan `Select` (opsi dari tabel data master dengan `is_active = true` dan `limit=100`).
- Pencarian: debounce 300ms ke parameter `search`; jumlah hasil diumumkan lewat `aria-live`.
- Filter tersimpan di **query string URL** dengan **nama yang sama dengan parameter API** (`?category_id=2&status=TERSEDIA&page=1`).

### 7.6 Tombol

| Varian | Gaya (shadcn `Button`) | Kegunaan |
|---|---|---|
| Primer | `variant="default"` | 1 per layar: **+ Tambah Aset**, **+ Catat Peminjaman**, **+ Catat Kerusakan** |
| Sekunder | `variant="outline"` | Ekspor, Batal |
| Tersier | `variant="link"` atau `variant="ghost"` | Aksi ringan, "Lihat semua" |
| Bahaya | `variant="destructive"` | Hapus, Nonaktifkan (selalu dengan konfirmasi) |
| Ikon | `size="icon"`, `aria-label` wajib | Notifikasi, ⋯, tutup |

- Tinggi: **44px** pada layar sentuh (`pointer-coarse:h-11`); 40px di desktop non-sentuh (`h-10`).
- State: default · hover · fokus · pressed · **disabled** · **loading** (`disabled` plus ikon `Loader2` berputar, tidak bisa ditekan ganda).
- Label berupa kata kerja: "Simpan Aset", "Catat Peminjaman", "Kembalikan Aset".

### 7.7 Form

- **Label selalu terlihat** di atas field (`FormLabel`). Placeholder hanya contoh.
- Wajib diisi ditandai teks "(wajib)" pada label, bukan warna saja.
- Tinggi input 44px pada layar sentuh, font 16px di mobile, batas `border-input` (3:1), radius 8px.
- **Validasi inline** saat blur (`mode: 'onBlur'` pada React Hook Form) dengan skema Zod dan pesan bahasa Indonesia, ditampilkan oleh `FormMessage`. Validasi sisi klien bersifat kemudahan, **database tetap penentu**. Error dari database dipetakan ke field bila ada `errors[]` (`API.md` 15.5), selain itu tampil sebagai `Alert` atau toast, dan fokus pindah ke field error pertama.
- Aturan validasi yang sama dengan `API.md`: contoh `tgl_beli` tidak boleh di masa depan, `garansi_sampai` tidak boleh sebelum `tgl_beli`, `tgl_rencana_kembali` pada atau setelah `tgl_pinjam`, `passwordBaru` minimal 8 karakter.
- Tipe input: `DatePicker` (gabungan `Popover` + `Calendar` shadcn, kirim `YYYY-MM-DD`), `CurrencyInput` kustom untuk `harga` dan `biaya` (format Rupiah, nilai disimpan sebagai angka).
- Pemilih aset atau master: `Combobox` (`Popover` + `Command`) dengan pencarian server, maks. 8 hasil terlihat.
- Form panjang (**Tambah Aset**) dipecah menjadi langkah: Identitas → Pembelian dan Garansi → Lokasi dan Penanggung Jawab → Foto ("Langkah 2 dari 4"). Foto diunggah **setelah** aset tersimpan (insert aset lalu upload ke Storage lalu update `foto`); jika unggah foto gagal, aset tetap tersimpan dan UI menawarkan "Coba unggah lagi".
- Tombol simpan sticky di bawah pada mobile.
- Konfirmasi sebelum meninggalkan form yang berubah.

### 7.8 Badge Status dan Kondisi

**`src/components/shared/StatusBadge.jsx`**

```jsx
import {
  CircleCheck, User, Wrench, CircleX, Archive, ArrowRightLeft, TriangleAlert, Undo2,
  CalendarClock, CircleAlert, RefreshCw, CircleMinus, Info,
} from 'lucide-react';

// Kunci = nilai enum di DATABASE.md. Nilai enum saling unik sehingga satu peta cukup.
// Kelas ditulis utuh (tidak disusun dinamis) agar terbaca oleh Tailwind.
const TONE = {
  tersedia:  'bg-st-tersedia-bg text-st-tersedia-fg',
  dipinjam:  'bg-st-dipinjam-bg text-st-dipinjam-fg',
  menunggu:  'bg-st-menunggu-bg text-st-menunggu-fg',
  perbaikan: 'bg-st-perbaikan-bg text-st-perbaikan-fg',
  terlambat: 'bg-st-terlambat-bg text-st-terlambat-fg',
  rusak:     'bg-st-rusak-bg text-st-rusak-fg',
  perhatian: 'bg-st-perhatian-bg text-st-perhatian-fg',
  dihapus:   'bg-st-dihapus-bg text-st-dihapus-fg',
};

const BADGES = {
  // asset_status
  TERSEDIA:        { label: 'Tersedia',        Icon: CircleCheck,    tone: 'tersedia' },
  DIPINJAM:        { label: 'Dipinjam',        Icon: User,           tone: 'dipinjam' },
  DALAM_PERBAIKAN: { label: 'Dalam Perbaikan', Icon: Wrench,         tone: 'perbaikan' },
  RUSAK:           { label: 'Rusak',           Icon: CircleX,        tone: 'rusak' },
  DIHAPUS:         { label: 'Dihapus',         Icon: Archive,        tone: 'dihapus' },
  // loan_status
  BERJALAN:        { label: 'Berjalan',        Icon: ArrowRightLeft, tone: 'dipinjam' },
  TERLAMBAT:       { label: 'Terlambat',       Icon: TriangleAlert,  tone: 'terlambat' },
  DIKEMBALIKAN:    { label: 'Dikembalikan',    Icon: Undo2,          tone: 'tersedia' },
  // maintenance_status
  DIJADWALKAN:     { label: 'Dijadwalkan',     Icon: CalendarClock,  tone: 'menunggu' },
  DILAPORKAN:      { label: 'Dilaporkan',      Icon: CircleAlert,    tone: 'perhatian' },
  PROSES:          { label: 'Diproses',        Icon: RefreshCw,      tone: 'perbaikan' },
  SELESAI:         { label: 'Selesai',         Icon: CircleCheck,    tone: 'tersedia' },
  DIBATALKAN:      { label: 'Dibatalkan',      Icon: CircleMinus,    tone: 'dihapus' },
  // asset_condition
  BAIK:            { label: 'Baik',            Icon: CircleCheck,    tone: 'tersedia' },
  CUKUP:           { label: 'Cukup',           Icon: Info,           tone: 'perbaikan' },
  RUSAK_RINGAN:    { label: 'Rusak Ringan',    Icon: CircleAlert,    tone: 'perhatian' },
  RUSAK_BERAT:     { label: 'Rusak Berat',     Icon: CircleX,        tone: 'rusak' },
};

export function StatusBadge({ value }) {
  const b = BADGES[value];
  if (!b) return null;
  const { Icon } = b;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium leading-tight ${TONE[b.tone]}`}>
      <Icon aria-hidden="true" className="size-3.5" />
      {b.label}
    </span>
  );
}
```

**Badge masa pakai (FR-29):** komponen terpisah `LifeBadge({ persen })` memetakan persen ke level bagian 3.6 dan menampilkan `"98% · Mendekati akhir"` dengan ikon.

### 7.9 Chart dan Visualisasi

Sumber data chart adalah RPC monitoring (`API.md` bagian 9). Chart dibuat dengan `ChartContainer` shadcn (pembungkus Recharts).

| Data | Jenis chart | Sumber | Catatan |
|---|---|---|---|
| Distribusi status aset | Donut atau bar horizontal | `per_status` | Label nilai dan persen langsung |
| Distribusi kondisi | Bar horizontal | `per_kondisi` | |
| Aset per kategori | Bar horizontal terurut | `per_kategori` | Maks. 8 kategori, sisanya "Lainnya" |
| Tren pengadaan | Bar vertikal atau garis | `trends.pengadaan` | Jumlah dan total harga, format `Rp` ringkas (jt/rb) |
| Biaya pemeliharaan per bulan | Bar vertikal | `trends.biaya_pemeliharaan` | Bulan tanpa data sudah bernilai 0 dari database |

**Aturan**

- Warna dari variabel `--chart-n` (otomatis mengikuti tema), contoh `fill="var(--chart-1)"`. **Tanpa hex di kode chart.**
- Setiap chart punya judul, **legenda terlihat**, dan ringkasan teks 1 kalimat (`aria-describedby`).
- Pembeda ganda: warna **dan** pola, penanda, atau label langsung.
- Tooltip dapat diaktifkan sentuh dan keyboard; area sentuh titik atau bar ≥ 44px (perluas area hit).
- Tombol **"Lihat sebagai tabel"** menampilkan data yang sama dalam `<table>`.
- Tinggi tetap (mobile 220 sampai 260px) agar tidak ada layout shift.
- State: skeleton saat memuat, kosong ("Belum ada data periode ini"), error dengan "Coba lagi".

### 7.10 Kartu Metrik

- Memakai komponen `Card`. Isi: label, angka besar, ikon pembeda di lingkaran tonal. Tren hanya bila datanya ada (teks "+12% bulan ini" dengan ikon panah **dan** teks).
- Mobile: grid 2 kolom; desktop: 4 sampai 5 kolom. Kartu dapat diketuk menuju daftar terfilter, tinggi ≥ 88px, ada state fokus. Contoh: "Terlambat 2" menuju `/loans?overdue=true`; "Tiket terbuka 5" menuju `/maintenances?status=DILAPORKAN`; "Garansi segera habis 4" menuju bagian daftar garansi di dashboard.

### 7.11 Dialog, Drawer, dan Lembar Bawah

| Konteks | Mobile | Desktop |
|---|---|---|
| Konfirmasi singkat | `AlertDialog` tengah, tombol penuh lebar bertumpuk | `AlertDialog` lebar 420px |
| Filter, menu aksi, pilihan | **`Drawer`** (vaul, dari bawah; sudut atas 16px, tinggi maks. 85%) | `Popover` atau `DropdownMenu` |
| Form sedang (Catat Peminjaman, Pengembalian, Selesaikan Perbaikan, Pindahkan Aset) | **`Drawer` bawah penuh** atau halaman penuh | `Dialog` lebar 560px atau `Sheet` kanan |
| Form panjang (Tambah Aset) | **Halaman penuh** | Halaman penuh |

- Komponen `ResponsivePanel` membungkus pilihan di atas: `Drawer` di mobile dan `Dialog` atau `Sheet` di desktop, dengan isi yang sama.
- Fokus terjebak di dalam, `Esc` menutup, fokus kembali ke pemicu (perilaku bawaan Radix, jangan dimatikan). Permukaan memakai `surface-raised`.
- **Aksi destruktif:** dialog menyebut objek spesifik ("Hapus Laptop Dell Latitude 5440 (AST-2026-0142)?"); tombol Bahaya di kanan; fokus awal di Batal (`AlertDialogCancel`).
- Drawer bawah tidak menutupi tombol utama.

### 7.12 Toast dan Banner

- Toast memakai **Sonner**: 4 sampai 6 detik, dapat ditutup, posisi di atas bottom nav pada mobile. Sukses memakai `role="status"`, error memakai `role="alert"`.
- Banner persisten (`Alert`) untuk **offline**, **peminjaman terlambat**, **garansi segera habis**, dan **lisensi segera kedaluwarsa**. Isi: ikon, teks, aksi.

### 7.13 Pemindai QR dan Stock Opname (FR-12, FR-38)

**Isi QR:** URL detail aset (`{origin}/assets/{id}`) yang dibuat di frontend dengan `qrcode.react` (`ARCHITECTURE.md` bagian 11). Label cetak memuat kode aset teks (`AST-2026-XXXX`) di bawah QR agar tetap terbaca bila QR rusak. Ukuran label dapat dipilih (misal 50×30 mm) dengan pratinjau; **selalu tema terang**.

**Halaman `/scan`**

- Layar penuh dengan bingkai pemindai (`html5-qrcode`), tombol senter, dan **"Masukkan kode manual"** (alternatif aksesibel).
- Hasil pindai membuka `/assets/:id` (parse dari URL). Input manual mencari `assets` dengan `search = kode_aset`.
- Tidak ditemukan: state kosong "Aset tidak terdaftar" dan tombol "Tambah aset baru".
- Umpan balik: getar singkat dan teks "Aset ditemukan".
- Izin kamera ditolak: jelaskan cara mengaktifkan dan tawarkan input manual.

**Mode Stock Opname (opsional, Could have)**

1. Pilih lokasi, aplikasi memuat aset lokasi itu (`assets` dengan `location_id`, `limit=100`).
2. Setiap aset yang dipindai ditandai **Ditemukan**; daftar menampilkan Ditemukan, Belum ditemukan, dan Tidak terdaftar di lokasi ini.
3. Hasil disimpan **di perangkat saja** (belum ada tabel di database, lihat `DATABASE.md` bagian 14). UI menampilkan keterangan ini dan tombol "Salin ringkasan".

### 7.14 Komponen Lain

- **Tab:** `Tabs` shadcn; di mobile boleh scroll horizontal di dalam kontainernya sendiri.
- **Timeline riwayat aset:** daftar `<ol>` kustom dari gabungan peminjaman, pemeliharaan, dan perpindahan (`API.md` 5.7) yang diurutkan waktu, dengan ikon, aktor, waktu relatif, dan tanggal absolut di tooltip.
- **Unggah foto:** `<input type="file">` dengan pratinjau, batas **2 MB**, hanya JPG atau PNG (sesuai `API.md` 5.6), kompres di klien, progres, dan pesan error jelas.
- **Unggah import:** CSV (maks. 5 MB), dibaca di browser (`API.md` 5.9).
- **Tooltip:** pelengkap saja; informasi penting tidak boleh hanya ada di tooltip.
- **Indikator seat lisensi:** `Progress` dengan teks ("46 dari 50 seat · sisa 4"), bukan warna saja.
- **Indikator sisa hari:** teks ("17 hari lagi", "Lewat 3 hari") dengan ikon, untuk garansi, lisensi, dan jadwal servis.

---

## 8. Proses Bisnis dan Alur Utama (sisi antarmuka)

Aturan bisnis resmi ada di `ARCHITECTURE.md` bagian 6 dan `API.md` bagian 5 sampai 7. Bagian ini menjelaskan bagaimana UI menyajikannya.

### 8.1 Siklus Status Aset

```
TERSEDIA ──(peminjaman dicatat)──► DIPINJAM
   ▲                                    │
   │◄────(dikembalikan, kondisi baik)───┘
   │                                    │
   │      (dikembalikan, kondisi rusak) ▼
   │◄────(perbaikan berhasil)──── DALAM_PERBAIKAN ──(perbaikan gagal)──► RUSAK
   │                                                                      │
   └──────────────── (Admin menghapus) ──► DIHAPUS ◄──────────────────────┘
```

- Status berubah **hanya lewat RPC** (peminjaman, pemeliharaan, penghapusan). Form ubah aset tidak menampilkan kolom status, lokasi, dan penanggung jawab (database menolak perubahan langsung kolom itu).
- Aksi yang bertentangan dinonaktifkan dengan alasan: aset `DIPINJAM` tidak bisa dipindahkan, dihapus, atau mulai diperbaiki ("Aset sedang dipinjam, selesaikan pengembalian terlebih dahulu").

### 8.2 Peminjaman (FR-15 sampai FR-19)

Peminjam tidak memakai aplikasi. Staf TI atau Admin mencatat semuanya.

1. **Catat peminjaman:** tombol **+ Catat Peminjaman** (halaman Peminjaman, atau **Pinjam** pada aset yang `TERSEDIA`). Form berisi aset (`TERSEDIA`, pencarian server), `peminjam_nama` (wajib), `peminjam_unit`, `peminjam_kontak`, `tgl_pinjam` (default hari ini), `tgl_rencana_kembali` (wajib), `keperluan` → RPC `create_loan`. Status peminjaman `BERJALAN`, aset `DIPINJAM`, dan penanggung jawab aset menjadi nama peminjam.
2. **Pengembalian:** drawer **Kembalikan Aset** berisi `kondisi_kembali` (wajib, radio 4 pilihan), `tgl_kembali` (default hari ini), dan `catatan` → RPC `return_loan`. Bila kondisi `RUSAK_RINGAN` atau `RUSAK_BERAT`, tampilkan info: "Aset akan masuk perbaikan dan tiket perbaikan dibuat otomatis." Setelah sukses, tampilkan tautan ke tiket yang dibuat.
3. **Terlambat:** banner dan badge, daftar terfilter `overdue=true`, notifikasi `LOAN_OVERDUE`.

Tab daftar `/loans`: **Semua · Berjalan · Terlambat · Dikembalikan** (memakai parameter `status` dan `overdue`).

**Konflik pencatatan bersamaan:** bila dua staf mencatat peminjaman aset yang sama hampir bersamaan, yang kedua mendapat 409 `Aset tidak tersedia`. UI menampilkan pesan itu dan menyegarkan daftar aset.

### 8.3 Pemeliharaan dan Perbaikan (FR-21 sampai FR-24)

| Pelaku | Aksi | Operasi |
|---|---|---|
| Admin, Staf TI | **Catat Kerusakan** (aset, deskripsi, nama pelapor) | RPC `create_maintenance` (jenis `KOREKTIF`) |
| Admin, Staf TI | **Jadwalkan Servis Berkala** (aset, deskripsi, `jadwal_berikutnya`) | RPC `create_maintenance` (jenis `PREVENTIF`) |
| Admin, Staf TI | **Mulai Perbaikan** (teknisi, tanggal mulai) | RPC `start_maintenance` |
| Admin, Staf TI | **Selesaikan** | RPC `complete_maintenance` |
| Admin, Staf TI | **Batalkan** (hanya `DILAPORKAN` atau `DIJADWALKAN`) | RPC `cancel_maintenance` |

**Form Selesaikan:** `hasil` (radio **Berhasil** atau **Gagal, aset tidak dapat diperbaiki**), `tindakan` (wajib), `biaya`, `teknisi`, `tgl_selesai`, `kondisi_aset`, dan untuk servis berkala `jadwal_berikutnya` (membuat jadwal berkala baru). Hasil Berhasil membuat aset `TERSEDIA`, hasil Gagal membuat aset `RUSAK`.

Tab `/maintenances`: **Tiket (KOREKTIF) · Jadwal (PREVENTIF)**, dengan filter status.

### 8.4 Penghapusan Aset (FR-08)

- Tombol **Hapus Aset** tampil **hanya untuk Admin**, dan aktif bila status aset `TERSEDIA` atau `RUSAK`. Untuk status lain tombol nonaktif dengan alasan (misal "Aset sedang dipinjam"). Staf TI tidak melihat tombol ini.
- Konfirmasi menyebut kode dan nama aset. Penghapusan adalah **soft delete** (RPC `delete_asset`): aset hilang dari daftar, riwayat tetap ada di laporan.
- Alur usulan dan persetujuan berjenjang tidak ada pada versi ini (bagian 16).

### 8.5 Perpindahan Aset (FR-20)

Drawer **Pindahkan Aset** (Admin, Staf TI) berisi lokasi tujuan, penanggung jawab baru (teks, boleh dikosongkan), dan alasan. Minimal salah satu terisi → RPC `transfer_asset`. Hasilnya muncul di tab Riwayat.

### 8.6 Lisensi (FR-27)

- Daftar lisensi: nama software, jenis, seat (indikator dan teks), tanggal kedaluwarsa dengan sisa hari, aset terkait (boleh kosong).
- Form: validasi `seat_terpakai` tidak melebihi `jumlah_seat`. Lisensi tanpa batas waktu mengosongkan tanggal kedaluwarsa.
- Filter cepat "Kedaluwarsa dalam 30 hari" memakai `expiring_in_days=30`.

### 8.7 Import Aset (FR-14, Could have)

Drawer **Import Aset**: unggah file CSV, tampilkan daftar kolom yang dibutuhkan (`API.md` 5.9), hasil ringkasan (total, berhasil, gagal) dan tabel baris gagal (nomor baris dan alasan). Bila semua baris gagal, tidak ada yang tersimpan dan UI menyatakannya dengan jelas.

### 8.8 Laporan (FR-33 sampai FR-35)

Halaman **Laporan**: pilih jenis (Aset, Peminjaman, Pemeliharaan, Lisensi), periode (date range), kategori, lokasi, status. Tombol **Pratinjau** memanggil RPC `report_*` dan menampilkan ringkasan dan tabel. Tombol **Unduh PDF** dan **Unduh Excel** membuat berkas di browser dari **data yang sama** (`API.md` 11 dan 15.4), sehingga isi pratinjau dan ekspor selalu sama.

### 8.9 Indikator Pemantauan (FR-25 sampai FR-30)

| Indikator | Sumber | Penyajian |
|---|---|---|
| Ringkasan total, status, kondisi, kategori | `monitoring_summary` | Kartu metrik dan chart |
| Garansi segera habis | `monitoring_warranty_expiring` | Daftar dengan "sisa hari" |
| Lisensi segera kedaluwarsa | `monitoring_license_expiring` | Daftar dengan seat |
| Servis terlewat | `monitoring_maintenance_overdue` | Daftar dengan "hari terlambat" |
| Mendekati akhir masa pakai | `monitoring_end_of_life` | Daftar dengan `LifeBadge` |
| Tren pengadaan dan biaya | `monitoring_trends` | Chart |

---

## 9. State Antarmuka

| State | Spesifikasi |
|---|---|
| **Loading** | Skeleton sesuai bentuk konten (kartu metrik, baris tabel atau kartu). Spinner hanya untuk aksi tombol. Tampilkan skeleton bila > 300ms. |
| **Kosong (belum ada data)** | Ikon SVG, judul, 1 kalimat, dan CTA. Contoh: "Belum ada aset. **+ Tambah Aset**". |
| **Kosong (hasil filter)** | "Tidak ada aset yang cocok dengan filter." dan **Reset Filter**. |
| **Error (400 validasi)** | Pesan per field dari `errors[]` atau pesan database di `Alert`. |
| **Error (409 konflik)** | Tampilkan `message` dari database apa adanya (sudah berbahasa Indonesia) di `Alert` atau toast, mis. "Aset tidak tersedia". |
| **Error (500 atau jaringan)** | Pesan ramah dan **Coba lagi**. Jangan tampilkan pesan teknis mentah. |
| **Offline** | Banner "Anda sedang offline. Data yang tampil adalah data terakhir." dengan keterangan "Diperbarui 10 mnt lalu". Tombol aksi tulis dinonaktifkan dengan alasan. Setelah tersambung, data diperbarui otomatis. |
| **Sesi habis (401)** | Arahkan ke `/login` dengan pesan "Sesi berakhir, silakan masuk lagi." |
| **Tidak aktif terlalu lama** | Logout otomatis setelah 30 menit tanpa aktivitas dengan pesan yang sama. |
| **Akun dinonaktifkan** | Login atau pemeriksaan sesi menampilkan "Akun dinonaktifkan. Hubungi Admin." |
| **Terlalu banyak percobaan (429)** | "Terlalu banyak percobaan masuk. Coba lagi beberapa saat lagi." |
| **Tidak berizin (403)** | "Anda tidak memiliki akses ke halaman ini." dan tombol ke beranda. |
| **Tidak ditemukan (404)** | "Halaman atau aset tidak ditemukan." dan tombol ke Data Aset. |
| **Disabled** | Visual redup dan alasan bila tidak jelas, mis. "Aset sedang dipinjam". |

---

## 10. Aksesibilitas (Target: WCAG 2.1 AA, kedua tema)

1. **Kontras:** teks ≥ 4,5:1; teks besar dan komponen UI ≥ 3:1. Hanya pakai token bagian 3.
2. **Bukan warna saja:** status, kondisi, masa pakai, validasi, tautan, dan menu aktif selalu punya ikon, teks, atau penanda bentuk.
3. **Fokus terlihat:** `:focus-visible` dengan outline 2px (`--ring`; di navy `--focus-on-navy`). Dilarang menghapus outline tanpa pengganti. Cincin fokus bawaan shadcn yang transparan (`ring-ring/50`) diganti cincin penuh. Fokus tidak boleh tertutup header atau bottom nav sticky (`scroll-padding`).
4. **Keyboard:** semua fungsi bisa dioperasikan keyboard; urutan tab mengikuti urutan visual; jebakan fokus hanya di dialog dan drawer (dengan `Esc`), disediakan Radix.
5. **Struktur:** landmark `header`, `nav` (beri `aria-label`), `main`; satu `h1` per halaman; **skip link** "Lompat ke konten utama".
6. **Tombol ikon:** wajib `aria-label` ("Notifikasi, 3 belum dibaca"). Ikon dekoratif `aria-hidden="true"`.
7. **Tabel:** `<table>` sungguhan (komponen `Table` shadcn sudah semantik). Beri `aria-label` atau caption `sr-only`. Daftar kartu memakai `<ul>` dan `<li>`.
8. **Live region:** notifikasi baru, toast, dan jumlah hasil filter lewat `aria-live="polite"`.
9. **Halaman aktif:** `aria-current="page"` (otomatis dari `NavLink`).
10. **Target sentuh ≥ 44×44px**, jarak ≥ 8px; gestur geser selalu punya alternatif tombol.
11. **Reduced motion** dihormati; **zoom 200%** dan lebar **320px** tanpa scroll dua arah.
12. **Bahasa:** `<html lang="id">` dan locale `id` pada date-fns dan `Calendar`.
13. **Sesi:** form tidak kehilangan data saat sesi habis (simpan draf form di memori sampai login ulang bila memungkinkan).
14. **Pengujian:** ESLint dengan konfigurasi bawaan Vite dan axe; uji manual keyboard dan pembaca layar (TalkBack atau VoiceOver) pada alur Catat Peminjaman, Pengembalian, dan Catat Kerusakan. Penggunaan `eslint-plugin-jsx-a11y` ditunda (PC-004) sampai tersedia versi yang kompatibel dengan ESLint yang masih didukung. Standar aksesibilitas WCAG 2.1 AA tetap berlaku.

### Anti-pattern yang Dilarang

- Placeholder sebagai satu-satunya label.
- Status, validasi, atau sisa waktu hanya dengan warna.
- Tombol ikon tanpa label aksesibel.
- Scroll horizontal pada halaman; tabel lebar di mobile.
- Aksi penting hanya muncul saat hover.
- Emoji sebagai ikon UI.
- Teks di bawah 12px; `user-scalable=no`.
- Hex mentah di komponen; hitam atau putih murni untuk latar mode gelap; `dark:` dengan warna manual.
- Menghapus tanpa konfirmasi.
- Spinner layar penuh untuk memuat data.

---

## 11. Peran, Hak Akses, dan Autentikasi

### 11.1 Matriks Peran dan Aksi

Sumber: `API.md` bagian 14. Tanda "—" berarti tidak tersedia: disembunyikan di UI **dan** ditolak database.

| Aksi atau layar | Admin | Staf TI |
|---|:--:|:--:|
| Dashboard | ✔ penuh | ✔ operasional |
| Lihat daftar dan detail aset | ✔ | ✔ |
| Tambah, ubah, foto, pindahkan, import aset | ✔ | ✔ |
| Hapus aset | ✔ | — |
| Cetak QR, pindai QR | ✔ | ✔ |
| Catat peminjaman dan pengembalian | ✔ | ✔ |
| Lihat daftar peminjaman | ✔ | ✔ |
| Catat kerusakan, jadwal servis, mulai, selesaikan, batalkan | ✔ | ✔ |
| Lihat daftar pemeliharaan | ✔ | ✔ |
| Lisensi | ✔ | ✔ |
| Data master | ✔ kelola | ✔ kelola |
| Kelola pengguna | ✔ | — |
| Indikator monitoring lanjutan | ✔ | ✔ |
| Laporan dan ekspor | ✔ | ✔ |
| Notifikasi, profil | ✔ | ✔ |
| Audit log | ✔ | — |
| Jalankan pengecekan otomatis manual | ✔ | — |

### 11.2 Dashboard per Peran

- **Admin:** metrik (total, tersedia, dipinjam, dalam perbaikan, rusak), banner terlambat, garansi, dan lisensi, chart distribusi, daftar "Perlu perhatian" (end-of-life, servis terlewat), **aktivitas terbaru** (5 baris dari `audit_logs`), dan tombol sekunder **Jalankan Pengecekan Otomatis** (RPC `run_jobs`, untuk demo).
- **Staf TI:** peminjaman aktif dan terlambat, tiket terbuka, servis terlewat, garansi dan lisensi segera habis, chart distribusi dan tren, mendekati akhir masa pakai, tombol cepat **Catat Peminjaman**, **Catat Kerusakan**, dan **Pindai QR**.

### 11.3 Autentikasi

Mengikuti `API.md` bagian 2 dan 3 serta `ARCHITECTURE.md` bagian 7.

1. **Masuk:** email dan password → `supabase.auth.signInWithPassword`. Pesan gagal login selalu sama ("Email atau password salah") agar tidak membocorkan akun terdaftar.
2. **Tidak ada pendaftaran mandiri.** Akun dibuat Admin (Edge Function `admin-users`). Admin menyampaikan password awal ke pengguna dan menyarankan menggantinya lewat Profil.
3. **Lupa password:** tidak ada alur mandiri. Halaman login memuat teks "Lupa password? Hubungi Admin." Admin memakai **Reset Password**; password sementara hanya tampil **sekali** di dialog dengan tombol Salin.
4. **Ganti password dan nama:** halaman Profil. Email hanya diubah Admin.
5. **Pengguna nonaktif:** `is_active = false`, akses langsung ditolak database pada request berikutnya, frontend memaksa logout, riwayat tetap utuh.
6. **Peran tidak dipercaya dari klien:** peran dibaca dari tabel `profiles` dan setiap operasi memeriksa ulang di database.
7. **Batas sesi:** token diperbarui otomatis, dan logout otomatis setelah 30 menit tidak aktif.
8. **Email:** format email biasa (boleh Gmail atau email organisasi). Login dengan Google, undangan lewat email, dan MFA tidak termasuk versi ini (bagian 16).

---

## 12. Integrasi dengan Backend

### 12.1 Klien Supabase

Satu instance `supabase-js` di `src/lib/supabase.js` (contoh di `API.md` 15.1). Fungsi pemanggil per modul di `src/api/*.js` yang melempar `AppError`, dan hook per fitur di `src/hooks/*.js`.

### 12.2 Pemetaan Hasil ke UI

| Hasil | Perilaku UI |
|---|---|
| Sukses | Toast sukses dengan teks yang ditulis frontend, invalidasi query terkait |
| 400 dengan `errors[]` (Edge Function) | Tampilkan di field form (`form.setError`), fokus ke field pertama |
| 400 tanpa `errors` (`PT400`, `check`) | `Alert` di atas form dengan `message` |
| 401 | Hapus state user, arahkan ke `/login` (kecuali pada login itu sendiri) |
| 403 (`PT403`, `42501`) | Halaman atau toast "Anda tidak memiliki akses" |
| 404 (`PT404`) | State tidak ditemukan |
| 409 (`PT409`, `23505`, `23503`) | Toast atau `Alert` dengan `message`; segarkan data agar status terbaru tampil |
| 429 | Pesan batas percobaan, tombol nonaktif sebentar |
| 500 / jaringan | Pesan ramah dan "Coba lagi" |

### 12.3 Cache TanStack Query

| Data | `queryKey` | `staleTime` | Catatan |
|---|---|---|---|
| Daftar aset | `['assets', params]` | 30 dtk | Invalidasi setelah tambah, ubah, hapus, pinjam, kembali, servis |
| Detail aset dan riwayat | `['asset', id]`, `['asset-history', id]` | 30 dtk | Invalidasi setelah transaksi terkait |
| Data master (dropdown) | `['master', jenis]` | 5 mnt | Invalidasi setelah kelola master |
| Dashboard dan monitoring | `['monitoring', …]` | 60 dtk | |
| Peminjaman, pemeliharaan | `['loans', params]`, `['maintenances', params]` | 30 dtk | |
| Notifikasi | `['notifications', params]` | `refetchInterval` 30 dtk | `meta.unread` untuk badge. Hentikan polling saat tab tidak aktif (`refetchIntervalInBackground: false`) |

### 12.4 Notifikasi (Dalam Aplikasi)

Tidak ada push atau WhatsApp. Email bersifat opsional (FR-32).

- **Pusat notifikasi:** popover di desktop, halaman penuh `/notifications` di mobile. Item belum dibaca ditandai ikon titik **dan** gaya tebal; klik menandai dibaca (`update({ dibaca: true })`). Tombol "Tandai semua dibaca" belum ada, jadi versi ini hanya per item.
- Badge angka di ikon lonceng dan pengumuman `aria-live="polite"` saat jumlah bertambah.
- Tautan berdasarkan `ref_type` dan `ref_id`: `asset` → `/assets/:id`, `loan` → `/loans`, `maintenance` → `/maintenances`, `license` → `/licenses`.

| Tipe | Ikon (lucide) |
|---|---|
| `LOAN_OVERDUE` | `TriangleAlert` |
| `MAINTENANCE_DUE` | `CalendarClock` |
| `WARRANTY_EXPIRING` | `ShieldCheck` |
| `LICENSE_EXPIRING` | `KeyRound` |
| `END_OF_LIFE` | `Hourglass` |

Semua notifikasi diterima Admin dan Staf TI aktif.

### 12.5 Offline

- Cache TanStack Query menampilkan data terakhir saat koneksi putus; banner offline muncul (`navigator.onLine` dan event `online`/`offline`).
- Aksi tulis **dinonaktifkan** saat offline dengan alasan "Perlu koneksi internet". Antrean aksi offline tidak ada pada versi ini (bagian 16).

### 12.6 Berkas

- Foto aset: unggah ke Supabase Storage (`API.md` 5.6). Kompres gambar di klien sebelum unggah agar di bawah 2 MB. URL foto dibuat dengan `getPublicUrl(path)`.
- Ekspor laporan: berkas dibuat di browser dari data RPC; nama berkas `laporan-{jenis}-{tanggal}.{ekstensi}`.
- Import aset: CSV dibaca di browser lalu dikirim ke RPC `import_assets`.

---

## 13. Pemetaan Layar dan Rute

Rute mengikuti `ARCHITECTURE.md` bagian 3.3. Nama parameter URL sama dengan nama parameter di `API.md`.

| Layar | Route | Peran | Operasi utama | FR |
|---|---|---|---|---|
| Masuk | `/login` | Publik | `signInWithPassword` | FR-01 |
| Dashboard | `/` | Admin, Staf TI | `monitoring_*`, `audit_logs` (Admin) | FR-25 sampai FR-30 |
| Data Aset | `/assets` | Admin, Staf TI | `assets` select | FR-08, FR-11 |
| Tambah Aset | `/assets/new` | Admin, Staf TI | `assets` insert, Storage | FR-08 sampai FR-10 |
| Ubah Aset | `/assets/:id/edit` | Admin, Staf TI | `assets` update | FR-08 |
| Detail Aset | `/assets/:id` | Admin, Staf TI | `assets`, riwayat | FR-12, FR-13 |
| Pindai QR | `/scan` | Admin, Staf TI | `assets` search | FR-12, FR-38 |
| Peminjaman | `/loans` | Admin, Staf TI | `loans`, `create_loan`, `return_loan` | FR-15 sampai FR-19 |
| Pemeliharaan | `/maintenances` | Admin, Staf TI | `maintenances`, RPC pemeliharaan | FR-21 sampai FR-24 |
| Lisensi | `/licenses` | Admin, Staf TI | `licenses` | FR-27 |
| Data Master | `/master/categories`, `/master/locations`, `/master/vendors` | Admin, Staf TI | `categories`, `locations`, `vendors` | FR-05 sampai FR-07 |
| Laporan | `/reports` | Admin, Staf TI | `report_*` | FR-33 sampai FR-35 |
| Notifikasi | `/notifications` | Admin, Staf TI | `notifications` | FR-31 |
| Pengguna | `/users` | Admin | `profiles`, `admin-users` | FR-03 |
| Audit Log | `/audit-logs` | Admin | `audit_logs` | FR-36, FR-37 |
| Profil | `/profile` | Admin, Staf TI | `profiles`, `updateUser` | FR-04 |
| Error | `/403`, `/404`, `/500` | Semua | — | — |

**Tindakan yang berupa panel di dalam halaman (bukan rute sendiri):** Catat Peminjaman, Kembalikan Aset, Catat Kerusakan, Jadwalkan Servis, Mulai dan Selesaikan Perbaikan, Pindahkan Aset, Import Aset, Reset Password. Deep link opsional: `/loans?pinjam=1&asset_id=12` membuka drawer Catat Peminjaman dengan aset terpilih (dipakai tombol **Pinjam** pada kartu atau detail aset).

**Persyaratan per layar**

- Semua route detail dapat dibuka langsung (deep link) dan menjaga perilaku tombol kembali.
- Filter, tab, dan halaman tersimpan di URL.
- Breadcrumb di desktop (`Data Aset › AST-2026-0142`); tombol kembali di mobile.
- Halaman pada rute yang tidak diizinkan untuk peran saat ini (misal Staf TI membuka `/users`) mengarah ke `/403`.

---

## 14. Konvensi Bahasa dan Format (Indonesia)

| Hal | Aturan | Contoh |
|---|---|---|
| Tanggal | `d MMM yyyy` (date-fns, locale `id`) | `2 Des 2026` |
| Tanggal dan waktu | `d MMM yyyy, HH.mm` + `WIB` (zona Asia/Jakarta) | `2 Des 2026, 14.30 WIB` |
| Kirim ke database | `YYYY-MM-DD` untuk tanggal | `2026-12-02` |
| Terima dari database | Kolom `date` berupa string `YYYY-MM-DD` (tampilkan dengan `parseISO`), kolom `timestamptz` berupa ISO 8601 | — |
| Waktu relatif | Dengan tanggal absolut di tooltip | `10 mnt lalu` |
| Mata uang | `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` | `Rp 1.250.000` |
| Angka | Titik ribuan, koma desimal | `1.250,5` |
| Kode aset | `AST-YYYY-NNNN` (dibuat database) | `AST-2026-0142` |
| Zona waktu | WIB untuk tampilan; database menyimpan UTC | — |
| Istilah | **Terlambat** (bukan Overdue), **Dipinjam**, **Pengembalian**, **Dalam Perbaikan**, **Pemeliharaan** | — |

**Microcopy**

- Tombol: kata kerja jelas ("Catat Peminjaman", "Kembalikan Aset", "Simpan Aset").
- Error: sebut masalah dan cara memperbaiki ("Tanggal kembali harus pada atau setelah tanggal pinjam.").
- Konfirmasi: sebut objek spesifik ("Hapus Laptop Dell Latitude 5440?").
- Kosong: jelaskan kondisi dan arah tindakan.
- Pesan error dari fungsi database sudah berbahasa Indonesia, tampilkan apa adanya.

---

## 15. Performa

- Pemisahan kode per route (`React.lazy`); muat Recharts, `html5-qrcode`, `exceljs`, dan `jspdf` hanya di halaman yang memakainya (impor dinamis).
- Impor ikon lucide satu per satu (`import { Wrench } from 'lucide-react'`). Tambahkan komponen shadcn hanya yang dipakai.
- Paginasi server-side (`range`). Virtualisasi hanya bila satu halaman memuat > 100 item.
- Pilih kolom yang diperlukan pada `select()` untuk daftar, jangan `select('*')` berlebihan pada tabel besar.
- Gambar: `loading="lazy"`, dimensi eksplisit, kompres sebelum unggah.
- Font Inter variable self-host, subset Latin, preload satu berkas.
- Target Lighthouse mobile: Performance ≥ 85, Accessibility ≥ 95, CLS < 0,1 (di kedua tema). Halaman utama dimuat di bawah 3 detik (PRD bagian 8).

---

## 16. Pengembangan Lanjutan

Fitur berikut **belum didukung** PRD, database, dan API. Spesifikasi ringkasnya disimpan agar bisa dikerjakan setelah dokumen lain diperluas. Setiap fitur butuh tabel dan operasi baru.

| Fitur | Ringkasan rancangan | Yang perlu ditambah |
|---|---|---|
| **Peran dan akun tambahan (Manajer, Karyawan)** | Pengajuan peminjaman mandiri, persetujuan, dan dashboard eksekutif | Nilai `app_role` baru, kebijakan RLS, status pengajuan pada `loans`, RPC persetujuan, notifikasi |
| **Daftar peminjam tetap** | Memilih peminjam dari daftar, tanpa mengetik ulang | Tabel `borrowers`, relasi dari `loans` |
| **Serah terima dan tanda tangan digital** | Checklist kondisi, tanda tangan penerima dan penyerah di kanvas (latar putih di kedua tema), Berita Acara PDF dengan hash SHA-256. Tanda tangan elektronik **tidak tersertifikasi**, bukan nasihat hukum | Tabel `handovers` dan `signatures`, penyimpanan berkas privat |
| **Alur penghapusan berjenjang** | Usul, setujui, eksekusi dengan checklist data wiping, status `USULAN_HAPUS`, nilai sisa dan metode | Tabel `disposal_requests`, status baru, RPC |
| **SLA tiket dan prioritas** | 4 prioritas (Kritis, Tinggi, Sedang, Rendah), target respons dan selesai dalam jam kerja, jeda SLA, eskalasi 80%, 100%, 150% | Kolom prioritas dan waktu SLA, job eskalasi |
| **Indeks kesehatan aset (0 sampai 100)** | Bobot: usia 35%, servis korektif 12 bulan 30%, kondisi 25%, garansi 10% | Fungsi hitung, riwayat inspeksi. Saat ini diganti indikator masa pakai (bagian 3.6) |
| **Rasio biaya servis** | Biaya servis kumulatif dibagi harga perolehan; di atas 50% diberi penanda "Pertimbangkan penggantian" | Agregasi biaya per aset |
| **Preventif per kategori** | Interval default per kategori dan tiket preventif otomatis | Kolom interval di `categories`, job pembuat tiket |
| **Antrean aksi offline** | Aksi diantrekan saat offline lalu disinkronkan, dengan penanganan konflik | Idempotensi pada RPC, penyimpanan antrean di klien |
| **Login Google dan undangan email** | OAuth Google, undangan Admin lewat email, MFA untuk Admin | Konfigurasi penyedia OAuth di Supabase Auth, templat undangan |
| **Notifikasi realtime** | Push lewat kanal Supabase Realtime per pengguna | Langganan Realtime pada `notifications` |
| **Tema tersimpan di server** | Sinkron antar perangkat | Kolom `theme` pada `profiles` |
| **Retensi data** | Audit log dan dokumen 5 tahun, notifikasi dibersihkan setelah 90 hari, soft delete aset 5 tahun | Job pembersihan, kebijakan organisasi. Angka ini hanya **rekomendasi default** |
| **Tandai semua notifikasi dibaca** | Satu tombol di pusat notifikasi | RPC `mark_all_notifications_read` |
| **Stock opname tersimpan** | Hasil pemindaian tersimpan dan bisa ditinjau | Tabel `stock_opnames` (`DATABASE.md` bagian 14) |

---

## 17. Checklist Sebelum Rilis

**Warna dan Teks (terang dan gelap)**

- [ ] Teks ≥ 4,5:1; komponen UI dan batas input ≥ 3:1, **diuji di kedua tema**
- [ ] Tidak ada hex mentah dan tidak ada `dark:` dengan warna manual di komponen; warna lewat token
- [ ] Status, kondisi, masa pakai, dan sisa hari selalu ikon dan teks
- [ ] Tidak ada kedipan tema saat muat (skrip anti-kedip aktif)
- [ ] Label QR, cetak laporan, dan area foto tetap terang
- [ ] Pesan error form terbaca di kedua tema (`danger-text`)
- [ ] Gaya fokus komponen shadcn memakai cincin penuh

**Mobile dan Layout**

- [ ] Diuji di 320, 360, 390, 768, 1024, 1440px; tanpa scroll horizontal
- [ ] Bottom nav ≤ 5 item; safe-area aman
- [ ] Daftar menjadi kartu di mobile; filter menjadi drawer bawah
- [ ] Semua target sentuh ≥ 44px, jarak ≥ 8px

**Komponen dan State**

- [ ] Tombol: hover, fokus, pressed, disabled, loading
- [ ] Form: label terlihat, validasi inline, error dekat field, error database dipetakan
- [ ] Setiap layar punya loading, kosong, error, offline
- [ ] Aksi destruktif (hapus aset, nonaktifkan pengguna) dikonfirmasi

**Proses Bisnis (sesuai `API.md` bagian 16)**

- [ ] Catat peminjaman → status aset `DIPINJAM` → kembalikan → `TERSEDIA`
- [ ] Pengembalian dengan kondisi rusak membuat tiket dan aset `DALAM_PERBAIKAN`
- [ ] Selesaikan perbaikan: hasil berhasil menjadi `TERSEDIA`, hasil gagal menjadi `RUSAK`
- [ ] Tombol Hapus Aset hanya tampil untuk Admin dan hanya aktif untuk `TERSEDIA` atau `RUSAK`
- [ ] Staf TI tidak melihat menu Pengguna dan Audit Log, dan URL-nya mengarah ke `/403`
- [ ] Garansi 30 hari muncul di dashboard dan notifikasi
- [ ] Ekspor PDF dan Excel sesuai filter dan sama dengan pratinjau

**Aksesibilitas**

- [ ] Fokus terlihat; navigasi keyboard penuh; skip link
- [ ] `aria-label` tombol ikon; `aria-live` notifikasi
- [ ] Reduced motion; zoom 200%
- [ ] axe dan Lighthouse bersih; uji pembaca layar pada alur utama

**Data dan Keamanan**

- [ ] Hanya kunci `anon` di kode klien; tidak ada `service_role`
- [ ] Peran diuji per akun terhadap semua operasi (403 benar)
- [ ] Logout otomatis setelah 30 menit tidak aktif
- [ ] Format tanggal dan mata uang `id-ID`

---

## 18. Log Keputusan

| # | Topik | Keputusan |
|---|---|---|
| 1 | Pustaka UI | **Tailwind CSS + shadcn/ui**; token kustom lewat CSS variable di `index.css` |
| 2 | Bahasa kode | **JavaScript**, bukan TypeScript |
| 3 | Mode gelap | **Didukung**: Terang, Gelap, Ikuti sistem. Token terpisah dan diuji kontrasnya (bagian 3 dan 4). Disimpan di `localStorage` |
| 4 | Peran | Hanya **Admin dan Staf TI** (`ADMIN`, `STAF_TI`). Peminjam bukan pengguna sistem |
| 5 | Peminjaman | Dicatat langsung oleh Admin atau Staf TI atas nama peminjam, tanpa pengajuan dan persetujuan |
| 6 | Lisensi software | **Termasuk cakupan** (FR-27) |
| 7 | Rute | Bahasa Inggris, sesuai `ARCHITECTURE.md`; label di UI bahasa Indonesia |
| 8 | Autentikasi | Email dan password lewat Supabase Auth, akun oleh Admin, tanpa pendaftaran mandiri dan tanpa Google OAuth pada versi ini |
| 9 | Notifikasi | Dalam aplikasi dengan polling 30 detik; tanpa push |
| 10 | Penghapusan aset | Soft delete langsung oleh Admin pada status `TERSEDIA` atau `RUSAK` |
| 11 | Indikator kondisi aset | **Persen umur ekonomis** (FR-29) |
| 12 | Ekspor | PDF dan Excel dibuat di browser dari data RPC yang sama dengan pratinjau |
| 13 | Fitur tanpa dukungan data | Dipindah ke bagian 16 sampai PRD, database, dan API diperluas |

### Parameter yang Dapat Disesuaikan Tanpa Mengubah Desain

Ambang masa pakai (default 90%) · interval polling notifikasi (default 30 detik) · batas ukuran foto (default 2 MB) · batas ukuran file import (5 MB) · jumlah hari peringatan garansi dan lisensi (default 30) · batas tidak aktif sebelum logout otomatis (default 30 menit) · jumlah baris per halaman.
