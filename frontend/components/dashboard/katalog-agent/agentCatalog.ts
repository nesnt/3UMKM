import type { CatalogAgentDefinition } from "./types";

export const CATALOG_AGENTS: CatalogAgentDefinition[] = [
  {
    id: "pemimpin",
    backendCode: "manager",
    nama: "Bima (Pemimpin)",
    kategori: "Manajemen",
    defaultActive: true,
    lockedActive: true,
    problemCodes: [],
    problemLabels: [],
    warna: ["#10b981", "#064e3b"],
    avatar: {
      skin: "#e8b896",
      hair: "#23192d",
      style: "short",
      outfit: "#23273a",
      acc: ["tie"],
      accColor: "#10b981",
    },
    ringkas:
      "Kepala kantor & koordinator tim AI yang menganalisis perintah dari Command Center lalu mendelegasikannya ke agent spesialis yang tepat.",
    tugas: [
      "Analisis perintah pengguna dari Command Center",
      "Delegasikan tugas ke agent spesialis yang aktif",
      "Rangkum hasil kerja tim menjadi laporan akhir",
    ],
    keahlian: [
      "Koordinasi tim AI",
      "Delegasi tugas",
      "Perencanaan misi",
      "Ringkasan eksekutif",
    ],
    aktivitasDefault: {
      bekerja: "Mengoordinasikan tugas tim AI",
      standby: "Siap menerima perintah & delegasi",
      menunggu: "Meninjau persetujuan tim",
    },
  },
  {
    id: "kasir",
    backendCode: "kasir_agent",
    nama: "Kasir",
    kategori: "Keuangan",
    defaultActive: true,
    problemCodes: ["bookkeeping", "time"],
    problemLabels: ["Pembukuan keuangan berantakan", "Waktu habis untuk tugas rutin"],
    warna: ["#2a9d8f", "#123e3a"],
    avatar: {
      skin: "#f1c7a5",
      hair: "#2b1d16",
      style: "bun",
      outfit: "#2a9d8f",
      acc: ["headband"],
      accColor: "#d8f3ee",
    },
    ringkas:
      "Mencatat nota penjualan, pemasukan, dan pengeluaran harian dari chat atau foto struk.",
    tugas: [
      "Catat nota & transaksi masuk/keluar dari chat",
      "Ekstrak nominal & item dari foto struk belanja",
      "Teruskan pembaruan kas ke modul Keuangan",
    ],
    keahlian: [
      "Nota penjualan",
      "Transaksi harian",
      "Foto struk",
      "Kas masuk/keluar",
    ],
    aktivitasDefault: {
      bekerja: "Mencatat nota & transaksi penjualan",
      standby: "Siap mencatat nota & transaksi",
      menunggu: "Menunggu persetujuan simpan transaksi",
    },
  },
  {
    id: "akuntan",
    backendCode: "akuntan_agent",
    nama: "Akuntan",
    kategori: "Keuangan",
    defaultActive: true,
    problemCodes: ["bookkeeping"],
    problemLabels: ["Pembukuan keuangan berantakan"],
    warna: ["#e9a825", "#5a3d0a"],
    avatar: {
      skin: "#f0c09c",
      hair: "#3b241d",
      style: "bob",
      outfit: "#e9a825",
      acc: ["glasses"],
      accColor: "#e9edff",
    },
    ringkas:
      "Menyusun laporan keuangan harian dan mingguan serta merangkum omzet, pengeluaran, dan laba bersih.",
    tugas: [
      "Susun laporan keuangan harian & mingguan",
      "Rangkum omzet, pengeluaran, dan laba bersih",
      "Siapkan laporan siap unduh (PDF/CSV)",
    ],
    keahlian: [
      "Laporan harian/mingguan",
      "Omzet",
      "Laba bersih",
      "Arus kas",
      "Export PDF/CSV",
    ],
    aktivitasDefault: {
      bekerja: "Menyusun laporan harian/mingguan",
      standby: "Siap menyusun laporan keuangan",
      menunggu: "Menunggu persetujuan perubahan transaksi",
    },
  },
  {
    id: "penagih",
    backendCode: "penagih_agent",
    nama: "Penagih",
    kategori: "Keuangan",
    defaultActive: false,
    problemCodes: ["bookkeeping", "time"],
    problemLabels: ["Pembukuan keuangan berantakan", "Waktu habis untuk tugas rutin"],
    warna: ["#3b5998", "#162344"],
    avatar: {
      skin: "#d9a07b",
      hair: "#1f1930",
      style: "short",
      outfit: "#3b5998",
      acc: ["glasses", "tie"],
      accColor: "#f5d36a",
    },
    ringkas:
      "Memantau piutang pelanggan yang belum lunas dan mengingatkan pembayaran dengan bahasa yang sopan.",
    tugas: [
      "Ingatkan piutang & tagihan jatuh tempo",
      "Susun pesan pengingat pembayaran yang sopan",
      "Catat pelunasan ke riwayat transaksi",
    ],
    keahlian: ["Piutang", "Tagihan", "Pengingat bayar", "Pelunasan"],
    aktivitasDefault: {
      bekerja: "Memeriksa tagihan jatuh tempo",
      standby: "Siap mengingatkan piutang",
      menunggu: "Menunggu izin kirim pengingat",
    },
  },
  {
    id: "gudang",
    backendCode: "gudang_agent",
    nama: "Gudang",
    kategori: "Operasional",
    defaultActive: true,
    problemCodes: ["stock", "time"],
    problemLabels: ["Sulit memantau stok", "Waktu habis untuk tugas rutin"],
    warna: ["#e4572e", "#5a210f"],
    avatar: {
      skin: "#c68863",
      hair: "#2b1d16",
      style: "short",
      outfit: "#e4572e",
      acc: ["hardhat"],
      accColor: "#f59e0b",
    },
    ringkas:
      "Memantau ketersediaan stok barang dan supplier, memotong stok saat terjual, serta memberi peringatan stok menipis.",
    tugas: [
      "Pantau stok produk & data supplier",
      "Potong stok otomatis saat penjualan tercatat",
      "Beri peringatan saat stok mencapai batas minimum",
    ],
    keahlian: [
      "Stok barang",
      "Supplier",
      "Stok menipis",
      "Restock",
      "Inventori",
    ],
    aktivitasDefault: {
      bekerja: "Memantau & memperbarui stok produk",
      standby: "Siap memantau stok & supplier",
      menunggu: "Menunggu persetujuan perubahan stok",
    },
  },
  {
    id: "penjadwal",
    backendCode: "penjadwal_agent",
    nama: "Penjadwal",
    kategori: "Operasional",
    defaultActive: false,
    problemCodes: ["time"],
    problemLabels: ["Waktu habis untuk tugas rutin"],
    warna: ["#0ea5a4", "#083c3c"],
    avatar: {
      skin: "#f1c7a5",
      hair: "#4a2535",
      style: "long",
      outfit: "#0ea5a4",
      acc: ["headband"],
      accColor: "#fcd34d",
    },
    ringkas:
      "Mengatur jadwal booking pelanggan, antrean pesanan, serta pengingat laporan dan tugas rutin.",
    tugas: [
      "Atur jadwal booking & antrean pesanan",
      "Kirim pengingat tugas operasional rutin",
      "Atur jadwal pengiriman laporan harian",
    ],
    keahlian: ["Booking", "Jadwal pesanan", "Jam kerja", "Pengingat rutin"],
    aktivitasDefault: {
      bekerja: "Mengatur jadwal booking & pesanan",
      standby: "Siap mengatur jadwal pesanan",
      menunggu: "Menunggu izin ubah jadwal booking",
    },
  },
  {
    id: "copywriter",
    backendCode: "copywriter_agent",
    nama: "Copywriter",
    kategori: "Pemasaran",
    defaultActive: true,
    problemCodes: ["marketing"],
    problemLabels: ["Bingung membuat konten promosi"],
    warna: ["#ec4899", "#561538"],
    avatar: {
      skin: "#f0c09c",
      hair: "#3b241d",
      style: "long",
      outfit: "#ec4899",
      acc: ["pencil"],
      accColor: "#fbbf24",
    },
    ringkas:
      "Membuat caption promosi dan desain poster produk sesuai gaya bicara usahamu, lalu menyimpannya di Arsip.",
    tugas: [
      "Buat caption promosi & desain poster produk",
      "Sesuaikan gaya bahasa dengan preferensi usaha",
      "Simpan hasil materi promosi rapi di Arsip",
    ],
    keahlian: [
      "Caption promo",
      "Desain poster",
      "Konten produk",
      "Arsip materi",
    ],
    aktivitasDefault: {
      bekerja: "Membuat caption & desain poster",
      standby: "Siap membuat caption & poster",
      menunggu: "Menunggu izin simpan hasil ke Arsip",
    },
  },
  {
    id: "promo",
    backendCode: "promo_agent",
    nama: "Promo",
    kategori: "Pemasaran",
    defaultActive: true,
    problemCodes: ["marketing"],
    problemLabels: ["Bingung membuat konten promosi"],
    warna: ["#f43f5e", "#591221"],
    avatar: {
      skin: "#e8b896",
      hair: "#5a3825",
      style: "short",
      outfit: "#f43f5e",
      acc: ["glasses", "tie"],
      accColor: "#fda4af",
    },
    ringkas:
      "Mengusulkan skema diskon, bundling, dan penawaran promo yang tetap menjaga margin keuntungan usaha.",
    tugas: [
      "Usul skema diskon & paket bundling produk",
      "Hitung simulasi margin sebelum promo dijalankan",
      "Sinkronkan materi promo dengan Copywriter",
    ],
    keahlian: [
      "Skema diskon",
      "Margin promo",
      "Bundling",
      "Strategi penawaran",
    ],
    aktivitasDefault: {
      bekerja: "Menghitung skema diskon & margin",
      standby: "Siap merancang diskon & margin",
      menunggu: "Menunggu izin terapkan skema promo",
    },
  },
  {
    id: "balas_chat",
    backendCode: "balas_chat_agent",
    nama: "Balas Chat",
    kategori: "Pemasaran",
    defaultActive: true,
    problemCodes: ["customer"],
    problemLabels: ["Sulit membalas pelanggan"],
    warna: ["#3a86ff", "#122f66"],
    avatar: {
      skin: "#f1c7a5",
      hair: "#2b1d16",
      style: "bob",
      outfit: "#3a86ff",
      acc: ["headset"],
      accColor: "#cfd6ee",
    },
    ringkas:
      "Membantu menjawab pertanyaan umum pelanggan tentang harga, ketersediaan stok, dan layanan usaha.",
    tugas: [
      "Jawab pertanyaan umum pelanggan dengan ramah",
      "Cek info harga & stok sebelum membalas",
      "Teruskan permintaan khusus ke pemilik usaha",
    ],
    keahlian: [
      "Balas pelanggan",
      "WhatsApp",
      "FAQ produk",
      "Info harga & stok",
    ],
    aktivitasDefault: {
      bekerja: "Menjawab pertanyaan pelanggan",
      standby: "Siap menjawab pelanggan umum",
      menunggu: "Menunggu izin kirim balasan",
    },
  },
  {
    id: "analis",
    backendCode: "analis_agent",
    nama: "Analis",
    kategori: "Analisis",
    defaultActive: true,
    problemCodes: ["bookkeeping", "marketing"],
    problemLabels: [
      "Pembukuan keuangan berantakan",
      "Bingung membuat konten promosi",
    ],
    warna: ["#7c3aed", "#2b135c"],
    avatar: {
      skin: "#d9a07b",
      hair: "#1f1930",
      style: "short",
      outfit: "#7c3aed",
      acc: ["glasses", "tie"],
      accColor: "#c4b5fd",
    },
    ringkas:
      "Membaca tren penjualan, mengidentifikasi produk terlaris, dan memberi saran perbaikan operasional.",
    tugas: [
      "Analisis tren penjualan harian & mingguan",
      "Identifikasi produk terlaris & sepi peminat",
      "Berikan saran strategis yang bisa ditindaklanjuti",
    ],
    keahlian: [
      "Analisis penjualan",
      "Tren omzet",
      "Produk terlaris",
      "Saran bisnis",
    ],
    aktivitasDefault: {
      bekerja: "Menganalisis tren penjualan",
      standby: "Siap menganalisis penjualan & saran",
      menunggu: "Menunggu izin kirim rekomendasi",
    },
  },
];

/**
 * Derive which agent codes should be active initially from the user's
 * Step 3 setup questionnaire problem codes (`bookkeeping`, `stock`, `marketing`, `customer`, `time`, `other`).
 */
export function getInitialActiveCodesForProblems(
  problemCodes: string[]
): Set<string> {
  const normalized = new Set(problemCodes.map((c) => c.trim().toLowerCase()));
  if (normalized.size === 0) {
    return new Set(
      CATALOG_AGENTS.filter((a) => !a.lockedActive && a.defaultActive).map(
        (a) => a.backendCode
      )
    );
  }

  const active = new Set<string>();
  for (const agent of CATALOG_AGENTS) {
    if (agent.lockedActive) continue;
    if (agent.problemCodes.some((code) => normalized.has(code))) {
      active.add(agent.backendCode);
    }
  }
  if (normalized.has("other") && active.size === 0) {
    active.add("kasir_agent");
    active.add("akuntan_agent");
  }
  if (active.size === 0) {
    active.add("kasir_agent");
  }
  return active;
}
