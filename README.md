# Nova (3UMKM) — AI-Powered Business Command Center & 3D Virtual Office

**Nova (3UMKM)** adalah platform manajemen operasional UMKM berbasis **AI Multi-Agent** yang divisualisasikan secara real-time di dalam **Kantor Virtual 3D**. Pemilik usaha dapat mencatat transaksi (termasuk dari foto nota/struk), memantau stok barang, melihat laporan keuangan, membuat materi promosi, hingga berkoordinasi lewat **Command Center** dan **Bot WhatsApp**—sementara setiap agent AI tampak bekerja langsung di ruang kerja 3D-nya.

> 🌐 **Live Staging:** [https://3-umkm.vercel.app/](https://3-umkm.vercel.app/) *(tersedia tombol **Coba Akun Demo** di halaman `/auth`)*

![Nova Landing Page](docs/images/landing-hero.png)

---

## Daftar Isi

- [Fitur Utama & Tampilan Aplikasi](#fitur-utama--tampilan-aplikasi)
- [Tim AI Agent (1 Manager + 8 Spesialis)](#tim-ai-agent-1-manager--8-spesialis)
- [Arsitektur & Tech Stack](#arsitektur--tech-stack)
- [Struktur Repository](#struktur-repository)
- [Menjalankan di Lokal](#menjalankan-di-lokal)
- [Endpoint API & WebSocket Utama](#endpoint-api--websocket-utama)
- [Deployment](#deployment)

---

## Fitur Utama & Tampilan Aplikasi

### 1. Beranda — Kantor Virtual 3D Interaktif (`/dashboard`)
Memantau aktivitas tim agent AI secara langsung di kantor virtual 3D berbasis Three.js. Tersedia kontrol mode waktu (*Live, Pagi, Istirahat, Sore, Malam, Meeting*), kamera (*Bebas / Otomatis*), balon status agent, **Mission Board**, serta kolom perintah cepat ke Bima (Manager).

![Beranda Kantor 3D](docs/images/beranda-3d-office.png)

### 2. Command Center (`/dashboard/command-center`)
Pusat komando berbasis chat untuk memberi perintah kerja dalam bahasa alami kepada **Bima (Agent Manager)**, termasuk unggah foto nota/struk, riwayat percakapan, serta formulir klarifikasi otomatis jika data barang/transaksi yang dikirim belum lengkap.

![Command Center](docs/images/command-center.png)

### 3. Keuangan (`/dashboard/keuangan`)
Ringkasan **Total Omzet**, **Total Pengeluaran**, **Laba Bersih**, rata-rata nilai transaksi, grafik arus kas harian, proporsi kategori, filter rentang waktu (*7 hari, 30 hari, 90 hari, Semua*), serta ekspor ke **Excel**, **CSV**, dan **PDF**.

![Keuangan](docs/images/keuangan.png)

### 4. Stok & Produk (`/dashboard/stok`)
Pengelolaan katalog produk beserta SKU, harga jual, HPP, satuan, batas minimum stok, status (*Aman, Menipis, Habis*), riwayat pergerakan stok, serta sinkronisasi pemotongan stok otomatis saat penjualan dicatat.

![Stok](docs/images/stok.png)

### 5. Katalog Agent (`/dashboard/katalog-agent`)
Mengelola 1 Manager AI + 8 Agent Spesialis dalam tampilan kartu 3D interaktif (*Standby / Aktif / Nonaktif*) dan filter per divisi (*Manajemen, Keuangan, Operasional, Pemasaran, Analisis*).

![Katalog Agent](docs/images/katalog-agent.png)

### 6. Modul Pendukung Lainnya
- **Daftar Tugas (`/dashboard/daftar-tugas`)**: Antrean *Human-in-the-Loop (HITL)* untuk meninjau, menyetujui (`approve`), atau menolak (`reject`) aksi sensitif agent sebelum dieksekusi ke database.
- **Arsip (`/dashboard/arsip`)**: Menyimpan dan mengunduh hasil generate AI (poster PNG/SVG, caption TXT, dokumen/laporan Markdown).
- **Profil & Pengaturan (`/dashboard/profile`, `/dashboard/settings`)**: Pengaturan profil usaha, mode otonomi agent, gaya bahasa, jam operasional, jadwal laporan harian, prioritas masalah bisnis, serta koneksi **Bot WhatsApp** (Fonnte / WAHA / Meta Cloud).
- **Autentikasi & Onboarding (`/auth`, `/login`, `/register`, `/setup`)**: Login, registrasi dengan indikator kekuatan kata sandi, **Coba Akun Demo**, dan *Setup Wizard* profil usaha.

---

## Tim AI Agent (1 Manager + 8 Spesialis)

| Agent | Kode (`agent_code`) | Divisi / Ruangan 3D | Tugas Utama |
| :--- | :--- | :--- | :--- |
| **Bima (Pemimpin)** | `manager` (Orchestrator) | Pimpinan AI | Memecah perintah pemilik usaha, menyusun rencana kerja, dan mendelegasikan tugas ke agent aktif. |
| **Agen Kasir** | `kasir_agent` | Keuangan (`Room_Finance`) | Mencatat pemasukan & pengeluaran dari chat atau foto nota/struk belanja. |
| **Agen Akuntan** | `akuntan_agent` | Keuangan (`Room_Finance`) | Menyusun rekap arus kas, laporan harian/mingguan, dan ringkasan laba bersih. |
| **Agen Gudang** | `gudang_agent` | Operasional (`Room_Stock`) | Menambah/mengubah/menghapus produk, memantau stok menipis, dan membuat draf PO restock supplier. |
| **Agen Penjadwal** | `penjadwal_agent` | Operasional (`Room_Stock`) | Mengatur jadwal booking pelanggan, antrean pesanan, jam operasional, dan jadwal laporan harian. |
| **Agen Copywriter** | `copywriter_agent` | Pemasaran (`Room_Marketing`) | Membuat caption media sosial dan desain poster promosi produk (SVG/PNG). |
| **Agen Promo** | `promo_agent` | Pemasaran (`Room_Marketing`) | Merancang strategi diskon dan paket bundling dengan perhitungan margin yang aman. |
| **Agen Balas Chat** | `balas_chat_agent` | Pemasaran (`Room_Service`) | Menjawab pertanyaan pelanggan berdasarkan data produk, harga, dan stok nyata. |
| **Agen Analis** | `analis_agent` | Analisis (`Room_HR`) | Menganalisis tren penjualan, produk terlaris, dan rekomendasi strategi bisnis. |

---

## Arsitektur & Tech Stack

```text
┌──────────────────────────────┐        REST API (/api/v1/*)         ┌──────────────────────────────┐
│   Frontend (Next.js 16)      │ ──────────────────────────────────▶ │   Backend (FastAPI + Python) │
│   React 19 · TypeScript      │ ◀────────────────────────────────── │   LangGraph · Google Gemini  │
│   Three.js (Kantor 3D)       │     WebSocket (/ws/3d-events/*)     │   Event3D Bus · Validators   │
└──────────────┬───────────────┘                                     └──────────────┬───────────────┘
               │                                                                    │
               └──────────────────────▶  Supabase (Auth & Postgres)  ◀──────────────┘
                                                                                    │
                                                                     ┌──────────────▼───────────────┐
                                                                     │   WhatsApp Gateway Webhook   │
                                                                     │   (Fonnte / WAHA / Meta)     │
                                                                     └──────────────────────────────┘
```

### Tech Stack Detail

#### 1. Frontend (`frontend/`)
| Kategori | Teknologi / Paket | Kegunaan |
| :--- | :--- | :--- |
| **Core Framework** | Next.js `16.4.6` (App Router, Turbopack), React `19.3.0`, TypeScript `^5` | Rendering halaman publik, autentikasi, dashboard, dan API route handler |
| **Styling & Animasi** | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), Motion `^15.0.2` | Tata letak responsif, desain UI gelap modern, dan transisi komponen |
| **Visualisasi 3D** | Three.js `^0.170.0` | Render kantor virtual 3D interaktif, ruangan tiap divisi, dan karakter agent |
| **Auth & Database** | `@supabase/ssr` `0.12.7`, `@supabase/supabase-js` `2.119.2` | Autentikasi sesi pengguna, akses Postgres, dan sinkronisasi data dashboard |
| **Ekspor Data** | ExcelJS `4.4.0` | Ekspor laporan transaksi keuangan ke format Excel (`.xlsx`) |
| **Quality & Testing** | ESLint `^9` (`eslint-config-next`), Playwright `^1.66.0` | Linting kode TypeScript/React dan pengujian E2E otomatis |

#### 2. Backend (`backend/`)
| Kategori | Teknologi / Paket | Kegunaan |
| :--- | :--- | :--- |
| **Runtime & API** | Python `>= 3.14`, FastAPI `>= 0.165.0`, Uvicorn `[standard]` `>= 0.55.0`, `uv` | REST API orchestrator, upload multipart nota/struk, dan manajemen proses asinkron |
| **AI & Multi-Agent** | LangGraph `>= 1.2.24`, `langchain-core` `>= 1.8.5`, `langchain-google-genai` `>= 4.5.3`, `google-genai` `>= 3.6.1` | Orkestrasi graph Manager–Specialist, structured output, vision nota, dan model fallback Gemini |
| **Validasi & Config** | Pydantic Settings `>= 2.16.3`, `python-multipart` `>= 0.0.34` | Validasi skema request/response, konfigurasi `.env`, dan parsing form/file |
| **Database & Storage** | `supabase` `2.34.1` (Postgres) | Persistensi bisnis, produk, transaksi, riwayat chat, arsip, dan antrean approval |
| **Integrasi & Media** | `httpx` `>= 0.28.1`, `pillow` `>= 11.0.0` | Komunikasi webhook/API WhatsApp (Fonnte, WAHA, Meta Cloud) serta pengolahan gambar/poster |
| **Real-time & Testing** | WebSocket (`Event3D` bus), Pytest `>= 9.2.0` | Streaming status & animasi 3D agent secara live serta unit/integration testing |

### Mekanisme Kontrol & Keamanan AI
- **Human-in-the-Loop (HITL)**: Aksi penting (seperti persetujuan draf PO restock atau nilai yang diestimasi AI) masuk ke antrean **Daftar Tugas** dan menunggu keputusan `approve` / `reject` pemilik usaha (bisa juga lewat balasan `SETUJU` / `TOLAK` di WhatsApp).
- **Validasi Input & Formulir Klarifikasi**: Jika perintah penambahan/perubahan stok atau transaksi kekurangan data wajib (misalnya harga atau jumlah awal), backend mengembalikan `clarification_form` agar frontend otomatis menampilkan formulir pengisian terstruktur.

---

## Struktur Repository

```text
3UMKM/
├── frontend/
│   ├── app/                     # Next.js App Router (/auth, /login, /register, /setup, /dashboard/*, /api/*)
│   ├── components/
│   │   ├── auth/                # Portal login, register, dan SetupWizard
│   │   ├── dashboard/           # CommandCenter, Keuangan, Stok, DaftarTugas, Arsip, KatalogAgent, Settings
│   │   ├── landing/             # Landing page publik + preview interaktif
│   │   └── office/              # Scene & view Kantor Virtual 3D (Three.js)
│   ├── lib/                     # Supabase client & orchestrator API client
│   └── package.json
├── backend/
│   ├── src/be_orchestrator/
│   │   ├── agents/              # Implementasi 8 specialist agents
│   │   ├── api/                 # FastAPI routes & dependencies
│   │   ├── db/                  # Supabase repository client
│   │   ├── integrations/        # Integrasi WhatsApp gateway (Fonnte, WAHA, Meta Cloud)
│   │   ├── orchestrator/        # LangGraph planner, executor, synthesizer
│   │   ├── services/            # Layanan pendukung (laporan, poster, dll.)
│   │   ├── ws/                  # WebSocket manager & Event3D bus
│   │   ├── config.py
│   │   ├── main.py
│   │   ├── schemas.py
│   │   └── validators.py
│   ├── sql/                     # Migrasi & seed agent di Supabase
│   ├── tests/                   # Unit & integration tests (pytest)
│   ├── pyproject.toml
│   └── railway.toml
├── docs/images/                 # Screenshot tampilan aplikasi dari staging
└── README.md
```

---

## Menjalankan di Lokal

### Prasyarat
- **Python >= 3.14** & [`uv`](https://docs.astral.sh/uv/)
- **Node.js 20+** & `npm`
- Project **Supabase** aktif + **Google Gemini API Key**

### 1. Setup & Jalankan Backend (`backend/`)
```bash
cd backend
cp .env.example .env
```

Lengkapi variabel di `backend/.env`:
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`
- *(Opsional untuk Bot WhatsApp)* `WA_PROVIDER`, `WA_API_TOKEN`, `WA_API_BASE_URL`, `WA_BOT_NUMBER`, `WA_WEBHOOK_SECRET`, `BACKEND_PUBLIC_URL`

Install dependency dan jalankan server:
```bash
uv sync
uv run uvicorn be_orchestrator.main:app --host 0.0.0.0 --port 8000 --reload
```
Cek kesehatan backend di `http://localhost:8000/health` (dokumentasi interaktif tersedia di `http://localhost:8000/docs`).

*(Opsional) Menjalankan test backend:*
```bash
uv run pytest -q
```

### 2. Setup & Jalankan Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
```

Pastikan `frontend/.env` berisi:
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`
- `NEXT_PUBLIC_ORCHESTRATOR_URL=http://localhost:8000`

Jalankan development server:
```bash
npm run dev
```
Buka `http://localhost:3000` di browser.

*(Opsional) Menjalankan lint & test E2E frontend:*
```bash
npm run lint
npm run test:e2e
```

---

## Endpoint API & WebSocket Utama

| Method / Protocol | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Cek status backend, konfigurasi Supabase, Gemini, dan jumlah katalog agent |
| `GET` | `/api/v1/businesses/{business_id}/context` | Ambil profil usaha, preferensi, katalog agent, dan status 3D live |
| `POST` | `/api/v1/orchestrate` | Kirim perintah teks ke Manager Orchestrator |
| `POST` | `/api/v1/orchestrate/upload` | Kirim perintah disertai lampiran foto nota/struk |
| `GET` | `/api/v1/businesses/{business_id}/tasks` | Ambil daftar tugas & antrean persetujuan (HITL) |
| `POST` | `/api/v1/tasks/{task_id}/decide` | Setujui (`approve`) atau tolak (`reject`) tugas agent |
| `GET` / `PATCH` | `/api/v1/businesses/{business_id}/settings` & `/preferences` | Konfigurasi otonomi, gaya bahasa, dan jam kerja agent |
| `GET` / `POST` / `DELETE` | `/api/v1/businesses/{business_id}/archives*` | Kelola dan unduh arsip hasil generate AI |
| `GET` / `POST` | `/api/v1/webhooks/whatsapp` | Verifikasi & penerima pesan masuk Bot WhatsApp |
| `WebSocket` | `/ws/3d-events/{business_id}` | Streaming event pergerakan & status agent 3D secara real-time |

---

## Deployment

- **Frontend (Vercel)**: Atur **Root Directory** ke `frontend` dan isi environment variables Supabase serta `NEXT_PUBLIC_ORCHESTRATOR_URL` dengan URL backend production.
- **Backend (Railway)**: Atur **Root Directory** ke `backend` (otomatis memakai `backend/railway.toml`: `uv run uvicorn be_orchestrator.main:app --host 0.0.0.0 --port $PORT` dengan healthcheck `/health`).
