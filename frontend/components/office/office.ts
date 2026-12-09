/** Logika kantor (murni, dites di scripts/test.mjs): siapa sedang apa jam berapa, timelapse, dan aktivitas santai. */
import { AGEN, BABAK, JADWAL, JAM_KANTOR, LAPORAN, type Agen, type RoomKey, type Laporan } from './config';

export type Activity = 'kerja' | 'laporan' | 'belajar' | 'istirahat' | 'siaga' | 'pulang';
export type TimePhase = 'pagi' | 'siang' | 'sore' | 'malam';
export interface Doing {
  activity: Activity;
  label: string;
}
export interface Desk {
  key: string;
  room: RoomKey;
  color: string;
  x: number;
  z: number;
}
export interface DeskState {
  desk: Desk;
  agen: Agen;
  doing: Doing;
  bubble: string | null;
  waiting: string[];
  urgent: string[];
}

export const toMin = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Hari ISO (1 Senin … 7 Minggu) dari Date. */
export const isoDay = (d: Date) => (d.getDay() === 0 ? 7 : d.getDay());

/** Apa yang dikerjakan agen pada `hari` (1–7) jam `time` (HH:MM). `selaluKerja` = akhir pekan dianggap hari kerja. */
export function agentDoing(
  key: string,
  hari: number,
  time: string,
  selaluKerja = false,
  workHours?: { start: string; end: string }
): Doing {
  const wd = selaluKerja && hari > 5 ? 4 : hari;
  const t = toMin(time);
  const openMin = toMin(workHours?.start || JAM_KANTOR.buka);
  const closeMin = toMin(workHours?.end || JAM_KANTOR.tutup);
  const inHours = openMin <= closeMin ? t >= openMin && t < closeMin : t >= openMin || t < closeMin;
  if (wd > 5 || !inHours) {
    return { activity: 'pulang', label: wd > 5 ? 'libur akhir pekan' : 'di luar jam kerja' };
  }
  for (const j of JADWAL) {
    if (j.agen !== '*' && !j.agen.includes(key)) continue;
    if (!j.hari.includes(wd)) continue;
    const s = toMin(j.mulai);
    if (t >= s && t < s + j.menit) return { activity: j.aktivitas, label: j.label };
  }
  if (t >= toMin('12:00') && t < toMin('13:00')) return { activity: 'istirahat', label: 'istirahat siang' };
  return { activity: 'siaga', label: 'siap menerima perintah' };
}

export const isNight = (time: string) => toMin(time) >= toMin('18:30') || toMin(time) < toMin('06:00');

/** Fase waktu kantor untuk penyesuaian pencahayaan 3D (pagi / siang / sore / malam). */
export function timePhase(time: string): TimePhase {
  const m = toMin(time);
  if (m >= toMin('18:30') || m < toMin('06:00')) return 'malam';
  if (m < toMin('11:00')) return 'pagi';
  if (m < toMin('15:30')) return 'siang';
  return 'sore';
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);

export function officeDesks(
  hari: number,
  time: string,
  selaluKerja = false,
  customAgents: readonly Agen[] = AGEN,
  customLaporan: Record<string, Laporan> = LAPORAN,
  overrides?: Record<string, { activity: Activity; label: string; bubble?: string }>,
  workHours?: { start: string; end: string }
): DeskState[] {
  return customAgents.map((a) => {
    const r = customLaporan[a.key] ?? {};
    const ov = overrides?.[a.key];
    const baseDoing = agentDoing(a.key, hari, time, selaluKerja, workHours);
    const bubbleRaw = ov?.bubble ?? r.ringkasan;
    return {
      desk: { key: a.key, room: a.ruang, color: a.warna, x: a.x, z: a.z },
      agen: a,
      doing: ov ? { activity: ov.activity, label: ov.label } : baseDoing,
      bubble: bubbleRaw ? clip(bubbleRaw, 110) : null,
      waiting: r.menunggu ?? [],
      urgent: r.mendesak ?? [],
    };
  });
}

export function missionBoard(desks: readonly DeskState[], customLaporan: Record<string, Laporan> = LAPORAN) {
  return {
    items: desks.flatMap((d) => d.waiting.map((text) => ({ key: d.agen.key, name: d.agen.nama, color: d.agen.warna, text }))),
    metrics: desks.flatMap((d) => ((customLaporan[d.agen.key] ?? LAPORAN[d.agen.key])?.angka ?? []).map((m: { label: string; nilai: string }) => ({ ...m, name: d.agen.nama }))),
  };
}

/* ---------- timelapse ---------- */

export const LAPSE_SECONDS = BABAK.reduce((n, a) => n + a.detik, 0);

export function lapseAt(t: number): { time: string; act: number; title: string; inAct: number } {
  let s = ((t % LAPSE_SECONDS) + LAPSE_SECONDS) % LAPSE_SECONDS;
  for (let i = 0; i < BABAK.length; i++) {
    const a = BABAK[i]!;
    if (s < a.detik || i === BABAK.length - 1) {
      const m = Math.min(Math.floor(toMin(a.dari) + Math.min(1, s / a.detik) * (toMin(a.sampai) - toMin(a.dari))), toMin(a.sampai));
      return { time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, act: i, title: a.judul, inAct: s };
    }
    s -= a.detik;
  }
  return { time: BABAK[0]!.dari, act: 0, title: BABAK[0]!.judul, inAct: 0 };
}

/* ---------- agen santai & aktivitas nyata di Central Social Hub + fasilitas ---------- */

export type IdleSpot = 'meja' | 'game' | 'sofa' | 'kopi' | 'kantin' | 'meeting' | 'print' | 'arsip' | 'toilet' | 'papan';
export const IDLE_LABEL: Record<IdleSpot, string> = {
  meja: 'siap menerima perintah',
  game: 'main game bareng di Hub',
  sofa: 'cerita & ngobrol di sofa',
  kopi: 'seduh kopi di Pantry',
  kantin: 'makan siang di Kantin',
  meeting: 'diskusi di Ruang Meeting',
  print: 'cetak dokumen di Area Print',
  arsip: 'cek stok & arsip di Gudang',
  toilet: 'cuci tangan di Restroom',
  papan: 'cek Mission Board',
};
const SPOTS: readonly IdleSpot[] = ['game', 'sofa', 'kopi', 'kantin', 'meeting', 'print', 'arsip', 'toilet', 'papan'];

export function idleAt(key: string, t: number, customAgents: readonly Agen[] = AGEN): { spot: IdleSpot; k: number; walking: boolean } {
  const i = Math.max(0, customAgents.findIndex((a) => a.key === key));
  const shifted = t + i * 7.1;
  const cycle = ((shifted % 30) + 30) % 30;
  const n = Math.floor(shifted / 30);
  const spot = SPOTS[(((n + i) % SPOTS.length) + SPOTS.length) % SPOTS.length]!;
  const ease = (x: number) => x * x * (3 - 2 * x);
  if (cycle < 7.0) return { spot, k: ease(cycle / 7.0), walking: true };
  if (cycle < 17.0) return { spot, k: 1, walking: false };
  if (cycle < 24.0) return { spot, k: 1 - ease((cycle - 17.0) / 7.0), walking: true };
  return { spot: 'meja', k: 0, walking: false };
}

/** URL: ?timelapse=1 (satu hari 30 detik), &rekam=1 (gambar per frame untuk skrip rekam), &jam=08.10 (jam tetap). */
export function params(q: URLSearchParams) {
  const jam = q.get('jam');
  return {
    lapse: q.get('timelapse') === '1',
    rec: q.get('rekam') === '1',
    time: jam && /^([01]\d|2[0-3])[:.][0-5]\d$/.test(jam) ? jam.replace('.', ':') : null,
    /** Default true: kantor contoh tetap bekerja di akhir pekan. ?libur=1 untuk jadwal sungguhan. */
    alwaysWork: q.get('libur') !== '1',
  };
}
