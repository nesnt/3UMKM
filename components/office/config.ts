/**
 * Konfigurasi Kantor 3D: nama kantor, ruangan, agen, jadwal, dan data contoh.
 * Dipindahkan dari referensi desain kantor-ai-template-main.
 */

import laporanAgen from './laporan.json';
import type { GayaId } from './gaya/daftar';

export const KANTOR = {
  nama: 'Kantor AI',
  /** Baris kecil di bawah nama (mis. nama perusahaan). */
  subjudul: 'Perusahaan Contoh',
};

export const GAYA: GayaId = 'asli';
export const TAMPIL_PEMILIH_GAYA = false;

/** Empat ruangan divisi kerja luas yang mengelilingi Central Social Hub (dipisahkan koridor 2m bebas bentrok). */
export const RUANGAN = [
  { key: 'keuangan', label: 'Keuangan', x0: -7.0, x1: -0.8, z0: -9.4, z1: -4.2, warna: '#efe3cf', karpet: '#e9a825' },
  { key: 'operasional', label: 'Operasional', x0: -0.8, x1: 4.8, z0: -9.4, z1: -4.2, warna: '#e9d9c4', karpet: '#e4572e' },
  { key: 'pemasaran', label: 'Pemasaran', x0: 4.8, x1: 11.6, z0: -9.4, z1: -4.2, warna: '#e3d6c6', karpet: '#ec4899' },
  { key: 'analisis', label: 'Analisis', x0: 7.8, x1: 12.8, z0: -2.2, z1: 4.4, warna: '#e4def0', karpet: '#7c3aed' },
] as const;
export type RoomKey = (typeof RUANGAN)[number]['key'];

export type GenderAgen = 'cowok' | 'cewek';
export type GayaRambut = 'klimis' | 'pendek' | 'belahTengah' | 'ikal' | 'bob' | 'cepol' | 'panjang' | 'kuncir';
export type AksesoriAgen =
  | 'jas'
  | 'dasi'
  | 'dasiKupu'
  | 'kacamata'
  | 'kacamataKotak'
  | 'headset'
  | 'topi'
  | 'visor'
  | 'baret'
  | 'bando'
  | 'lanyard'
  | 'apron'
  | 'rompi';

export interface TampilanAgen {
  gender: GenderAgen;
  rambut: GayaRambut;
  warnaRambut?: string;
  warnaKulit?: string;
  aksesoris?: AksesoriAgen[];
}

export interface Agen {
  key: string;
  nama: string;
  /** Tugasnya, satu baris. */
  tugas: string;
  ruang: RoomKey;
  /** Warna baju. */
  warna: string;
  /** Posisi meja (x kiri–kanan −9…9, z belakang–depan −4…3.6). */
  x: number;
  z: number;
  /** Arah hadap meja (0 = hadap belakang/-Z, Math.PI = hadap depan/+Z ke arah kamera). */
  rot?: number;
  /** Ikon agen untuk tampilan popup detail. */
  ikon?: string;
  /** Variasi visual karakter chibi modular (gender, rambut, aksesoris). */
  tampilan?: TampilanAgen;
}

export const PEMIMPIN_AGEN: Agen = {
  key: 'pemimpin',
  nama: 'Bima (Pemimpin)',
  tugas: 'Kepala Kantor & Koordinator Tim',
  ruang: 'operasional',
  warna: '#10b981',
  x: -9.8,
  z: -7.35,
  rot: Math.PI,
  ikon: '👔',
  tampilan: {
    gender: 'cowok',
    rambut: 'klimis',
    warnaRambut: '#23192d',
    warnaKulit: '#e8b896',
    aksesoris: ['jas', 'dasi'],
  },
};

/** Sembilan agen katalog aktif di 4 ruangan divisi lega sekeliling Central Social Hub. Pemimpin di Ruang Eksekutif belakang kiri. */
export const AGEN: Agen[] = [
  // Keuangan (x: -7.0 .. -0.8, z: -9.4 .. -4.2, pintu x = -3.9)
  {
    key: 'kasir',
    nama: 'Kasir',
    tugas: 'Catat nota & transaksi',
    ruang: 'keuangan',
    warna: '#2a9d8f',
    x: -5.5,
    z: -7.4,
    rot: Math.PI,
    ikon: '🧾',
    tampilan: { gender: 'cewek', rambut: 'cepol', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['apron', 'visor'] },
  },
  {
    key: 'akuntan',
    nama: 'Akuntan',
    tugas: 'Laporan harian/mingguan',
    ruang: 'keuangan',
    warna: '#e9a825',
    x: -2.3,
    z: -7.4,
    rot: Math.PI,
    ikon: '🧮',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['kacamata', 'lanyard'] },
  },
  {
    key: 'penagih',
    nama: 'Penagih',
    tugas: 'Ingatkan piutang',
    ruang: 'keuangan',
    warna: '#3b5998',
    x: -5.5,
    z: -5.5,
    rot: 0,
    ikon: '📋',
    tampilan: { gender: 'cowok', rambut: 'klimis', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['dasi', 'kacamataKotak'] },
  },
  // Operasional (x: -0.8 .. +4.8, z: -9.4 .. -4.2, pintu x = +2.0)
  {
    key: 'gudang',
    nama: 'Gudang',
    tugas: 'Pantau stok & supplier',
    ruang: 'operasional',
    warna: '#e4572e',
    x: 0.6,
    z: -6.8,
    rot: Math.PI,
    ikon: '📦',
    tampilan: { gender: 'cowok', rambut: 'pendek', warnaRambut: '#2b1d16', warnaKulit: '#c68863', aksesoris: ['rompi', 'topi'] },
  },
  {
    key: 'penjadwal',
    nama: 'Penjadwal',
    tugas: 'Atur booking & pesanan',
    ruang: 'operasional',
    warna: '#0ea5a4',
    x: 3.4,
    z: -6.8,
    rot: Math.PI,
    ikon: '📅',
    tampilan: { gender: 'cewek', rambut: 'kuncir', warnaRambut: '#4a2535', warnaKulit: '#f1c7a5', aksesoris: ['bando', 'lanyard'] },
  },
  // Pemasaran (x: +4.8 .. +11.6, z: -9.4 .. -4.2, pintu x = +8.2)
  {
    key: 'copywriter',
    nama: 'Copywriter',
    tugas: 'Caption & poster',
    ruang: 'pemasaran',
    warna: '#ec4899',
    x: 6.4,
    z: -7.4,
    rot: Math.PI,
    ikon: '✍️',
    tampilan: { gender: 'cewek', rambut: 'panjang', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['baret'] },
  },
  {
    key: 'promo',
    nama: 'Promo',
    tugas: 'Usul diskon & margin',
    ruang: 'pemasaran',
    warna: '#f43f5e',
    x: 10.0,
    z: -7.4,
    rot: Math.PI,
    ikon: '🏷️',
    tampilan: { gender: 'cowok', rambut: 'ikal', warnaRambut: '#5a3825', warnaKulit: '#e8b896', aksesoris: ['kacamata', 'dasiKupu'] },
  },
  {
    key: 'balas_chat',
    nama: 'Balas Chat',
    tugas: 'Jawab pelanggan umum',
    ruang: 'pemasaran',
    warna: '#3a86ff',
    x: 6.4,
    z: -5.5,
    rot: 0,
    ikon: '💬',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['headset', 'lanyard'] },
  },
  // Analisis (x: +7.8 .. +12.8, z: -2.2 .. +4.4, pintu barat z = +1.1)
  {
    key: 'analis',
    nama: 'Analis',
    tugas: 'Analisis penjualan & saran',
    ruang: 'analisis',
    warna: '#7c3aed',
    x: 10.3,
    z: 1.1,
    rot: Math.PI,
    ikon: '📊',
    tampilan: { gender: 'cowok', rambut: 'belahTengah', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['jas', 'kacamataKotak', 'dasiKupu'] },
  },
];

export type Aktivitas = 'kerja' | 'laporan' | 'belajar';

/** Jadwal kerja (WIB). `agen: '*'` = semua agen. `hari` 1 = Senin … 7 = Minggu. `menit` = lama tampil. */
export const JADWAL: { agen: string[] | '*'; mulai: string; menit: number; hari: number[]; aktivitas: Aktivitas; label: string }[] = [
  { agen: ['kasir', 'akuntan'], mulai: '07:32', menit: 25, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'mencatat nota & kas pagi…' },
  { agen: ['gudang', 'penjadwal'], mulai: '07:57', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'cek stok & jadwal pesanan…' },
  { agen: ['copywriter', 'promo', 'balas_chat'], mulai: '08:05', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'menyiapkan konten & balas chat…' },
  { agen: ['penagih', 'analis'], mulai: '08:12', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'kerja', label: 'cek piutang & tren penjualan…' },
  { agen: '*', mulai: '15:42', menit: 25, hari: [1, 2, 3, 4, 5], aktivitas: 'laporan', label: 'menulis laporan harian…' },
  { agen: '*', mulai: '18:30', menit: 30, hari: [1, 2, 3, 4, 5], aktivitas: 'belajar', label: 'evaluasi & belajar sore…' },
  { agen: ['analis'], mulai: '20:55', menit: 15, hari: [6], aktivitas: 'belajar', label: 'evaluasi & belajar mingguan…' },
];

/** Jam kantor: di luar jadwal, agen "siap menerima perintah" (atau ngopi, lihat papan, ngobrol). */
export const JAM_KANTOR = { buka: '07:30', tutup: '18:00' };

export interface Laporan {
  /** Ringkasan hari ini (gelembung di atas kepala). */
  ringkasan?: string;
  /** Butir yang menunggu keputusanmu (tanda "!" dan Mission Board). */
  menunggu?: string[];
  /** Butir mendesak (mejanya berkedip). */
  mendesak?: string[];
  /** Angka hari ini (Mission Board). */
  angka?: { label: string; nilai: string }[];
}

export const LAPORAN: Record<string, Laporan> = {
  pemimpin: {
    ringkasan: 'Siap menerima perintah Bos & mengkoordinasikan seluruh staf kantor.',
    menunggu: [],
    mendesak: [],
    angka: [{ label: 'Tim Siaga', nilai: '100%' }],
  },
  ...laporanAgen,
};

/** Timelapse: satu hari dalam tiga babak (detik = lama tiap babak di video). */
export const BABAK = [
  { dari: '07:28', sampai: '08:44', detik: 12, judul: 'Pagi · radar & email' },
  { dari: '15:36', sampai: '16:10', detik: 9, judul: 'Sore · laporan harian' },
  { dari: '19:52', sampai: '20:26', detik: 9, judul: 'Malam · belajar' },
];
