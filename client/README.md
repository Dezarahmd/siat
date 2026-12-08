# SIAT — Frontend

Frontend Sistem Informasi Pengelolaan dan Pemantauan Aset Teknologi Informasi (SIAT).

## Tech Stack

- React (JavaScript)
- Vite
- Tailwind CSS v4
- ESLint

## Instalasi

Jalankan dari direktori `client/`:

```bash
npm install
```

## Development

```bash
npm run dev
```

Akses aplikasi melalui http://localhost:5173.

## Production Build

```bash
npm run build
```

Hasil build tersedia pada direktori `dist/`.

## Preview Production Build

```bash
npm run preview
```

## Linting

```bash
npm run lint
```

## Path Alias

Alias `@/` mengarah ke direktori `src/` dan dikonfigurasi melalui `vite.config.js` serta `jsconfig.json`.

## Environment Variables

Gunakan `.env.example` sebagai referensi konfigurasi `.env.local`.

Jangan memasukkan `.env.local` atau kunci rahasia ke Git.

## Dokumentasi Proyek

Dokumentasi utama SIAT tersedia pada direktori `../docs/`.

Panduan pengembangan tersedia pada `../AGENTS.md`.
