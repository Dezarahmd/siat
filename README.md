
# SIAT

Sistem Informasi Pengelolaan dan Pemantauan Aset Teknologi Informasi.

## Overview

SIAT merupakan aplikasi berbasis web yang dirancang untuk membantu pengelolaan, pencatatan, dan pemantauan aset teknologi informasi secara terpusat, sistematis, dan terdokumentasi.

Project ini dikembangkan sebagai tugas kuliah.

## Features

- Authentication dan Role-Based Access Control (RBAC)
- Manajemen data master
- Manajemen aset TI
- Peminjaman dan pengembalian aset
- Perpindahan aset
- Pemeliharaan aset
- Manajemen lisensi software
- Dashboard dan monitoring aset
- Notifikasi
- Laporan dan ekspor data
- Audit log
- QR Code

## Tech Stack

### Frontend

- React
- JavaScript
- Vite
- Tailwind CSS v4
- shadcn/ui
- React Router
- TanStack Query
- React Hook Form
- Zod
- Recharts
- Lucide React

### Backend

- Supabase
- PostgreSQL
- Supabase Auth
- Supabase Storage
- Row Level Security (RLS)
- Database Functions (RPC)
- Edge Functions
- pg_cron

### Development Tools

- Node.js
- npm
- Git
- GitHub
- Docker Desktop
- Supabase CLI
- ESLint
- Prettier

## Project Structure

```text
siat/
├── client/
├── supabase/
├── scripts/
├── docs/
├── AGENTS.md
├── README.md
└── .gitignore
```

## Documentation

| Document | Description |
|---|---|
| [PRD](docs/PRD.md) | Product Requirements Document |
| [Tech Stack](docs/TECH_STACK.md) | Technology specifications |
| [Architecture](docs/ARCHITECTURE.md) | System architecture |
| [Database](docs/DATABASE.md) | Database design and security |
| [API](docs/API.md) | API and operation contracts |
| [Design](docs/DESIGN.md) | UI/UX design specifications |
| [Tasks](docs/TASKS.md) | Development roadmap and tasks |
| [Agents](AGENTS.md) | AI coding agent guidelines |

## User Roles

- **Administrator (ADMIN)**
- **Staf TI (STAF_TI)**

## Getting Started

Setup instructions will be added after the development environment is initialized.

## Development Status

Currently in Phase 0 — Project Setup.

## Author

Dezar Ahmad Ramadhan

Universitas Bina Sarana Informatika
