# 3UMKM — AI-Powered Business Command Center & 3D Virtual Office

**3UMKM** adalah platform manajemen bisnis dan asisten AI multi-agen yang dirancang untuk membantu pelaku UMKM mengelola operasional harian—mulai dari pencatatan keuangan, manajemen stok barang, hingga delegasi tugas ke agen AI spesialis yang divisualisasikan secara real-time di dalam kantor virtual 3D.

---

## Struktur Repository

```text
3UMKM/
├── frontend/          # Aplikasi web Next.js (UI Dashboard, Kantor 3D, Command Center)
├── backend/           # Layanan orkestrator AI FastAPI + LangGraph + WebSocket
└── README.md          # Dokumentasi utama project
```

---

## Spesifikasi & Teknologi

### 1. Frontend (`frontend/`)
- **Framework**: Next.js 16 (App Router, Turbopack), React, TypeScript
- **Visualisasi 3D**: Three.js (`OfficeScene`, `OfficeView`) untuk simulasi kantor virtual 3D interaktif
- **Database & Auth**: Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Komunikasi Backend**:
  - **REST API** ke `NEXT_PUBLIC_ORCHESTRATOR_URL` (`/health`, `/api/v1/orchestrate`, `/api/v1/businesses/{id}/context`, `/api/v1/tasks/{id}/decide`)
  - **WebSocket** (`/ws/3d-events/{businessId}`) untuk sinkronisasi animasi dan status agen AI secara real-time
- **Fitur Utama**:
  - **Command Center**: Mengirim perintah/prompt ke orchestrator AI dan menyetujui (*approve/reject*) tugas yang membutuhkan konfirmasi.
  - **Kantor 3D**: Memantau aktivitas agen AI secara live, status koneksi engine, dan interaksi ruang kerja virtual.
  - **Keuangan & Stok**: Pencatatan transaksi keuangan, katalog produk, batas stok minimum, dan pagination.
  - **Onboarding & Profil**: Setup wizard bisnis, login/register, dan demo login.

### 2. Backend (`backend/`)
- **Framework**: Python, FastAPI, Uvicorn
- **AI & Orkestrasi**: LangGraph + Google Gemini (`GEMINI_MODEL` dengan fallback model)
- **Database**: Supabase (Postgres)
- **Real-time**: WebSocket event bus (`/ws/3d-events/{businessId}`)
- **Deployment**: Siap deploy ke Railway melalui `backend/railway.toml`

---

## Cara Menjalankan di Lokal

### 1. Menjalankan Backend (`backend/`)
```bash
cd backend
cp .env.example .env
# Isi SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_PUBLISHABLE_KEY, dan GEMINI_API_KEY di .env
uv sync
uv run uvicorn be_orchestrator.main:app --reload --port 8000
```

### 2. Menjalankan Frontend (`frontend/`)
```bash
cd frontend
npm install
# Pastikan .env berisi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
# dan NEXT_PUBLIC_ORCHESTRATOR_URL=http://localhost:8000 (atau URL Railway)
npm run dev
```

Buka `http://localhost:3000` di browser.

---

## Deployment
- **Frontend**: Deploy ke Vercel dengan mengatur **Root Directory** ke `frontend` dan mengisi environment variable `NEXT_PUBLIC_ORCHESTRATOR_URL` dengan URL backend.
- **Backend**: Deploy ke Railway dengan mengatur **Root Directory** ke `backend` (menggunakan `backend/railway.toml`).
