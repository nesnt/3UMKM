// Tes logika kantor: node scripts/test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const O = (await runnerImport(path.join(root, 'src/office.ts'), { root, configFile: false, cacheDir: path.join(os.tmpdir(), 'kantor-vite'), logLevel: 'error' })).module;

let n = 0;
const t = (name, fn) => {
  fn();
  n++;
};
t('jadwal pagi, laporan, belajar, libur', () => {
  assert.equal(O.agentDoing('gudang', 1, '07:57').label, 'cek stok & jadwal pesanan…');
  assert.equal(O.agentDoing('kasir', 1, '07:32').activity, 'kerja');
  assert.equal(O.agentDoing('copywriter', 1, '15:50').activity, 'laporan');
  assert.equal(O.agentDoing('analis', 6, '21:00').activity, 'belajar');
  assert.equal(O.agentDoing('gudang', 1, '10:00').activity, 'siaga');
  assert.equal(O.agentDoing('gudang', 1, '12:15').activity, 'istirahat');
  assert.equal(O.agentDoing('gudang', 1, '23:00').activity, 'pulang');
  assert.equal(O.timePhase('08:15'), 'pagi');
  assert.equal(O.timePhase('12:15'), 'siang');
  assert.equal(O.timePhase('16:00'), 'sore');
  assert.equal(O.timePhase('20:30'), 'malam');
  assert.equal(O.agentDoing('gudang', 6, '07:57').activity, 'pulang');
  assert.equal(O.agentDoing('gudang', 6, '07:57', true).activity, 'kerja');
});
t('timelapse tiga babak, berulang', () => {
  assert.equal(O.LAPSE_SECONDS, 30);
  assert.equal(O.lapseAt(0).time, '07:28');
  assert.equal(O.lapseAt(16).act, 1);
  assert.equal(O.lapseAt(30).time, '07:28');
});
t('agen santai pergi dan kembali', () => {
  const seen = new Set();
  for (let x = 0; x < 48; x += 0.5) seen.add(O.idleAt('kasir', x).spot);
  assert.ok(seen.has('meja') && seen.size >= 3);
});
t('meja dan Mission Board', () => {
  const desks = O.officeDesks(1, '10:00');
  assert.equal(desks.length, 9);
  assert.ok(desks.every((d) => d.bubble));
  assert.ok(O.missionBoard(desks).items.length >= 4);
});
t('parameter URL', () => {
  assert.deepEqual(O.params(new URLSearchParams('timelapse=1&rekam=1&jam=08.10')), { lapse: true, rec: true, time: '08:10', alwaysWork: true });
});
const G = (await runnerImport(path.join(root, 'src/gaya/daftar.ts'), { root, configFile: false, cacheDir: path.join(os.tmpdir(), 'kantor-vite'), logLevel: 'error' })).module;
t('16 gaya + asli, urutan pilihan gaya', () => {
  assert.equal(G.DAFTAR_GAYA.length, 17);
  assert.equal(new Set(G.DAFTAR_GAYA.map((g) => g.id)).size, 17);
  assert.equal(G.DAFTAR_GAYA.filter((g) => g.jenis === 'paduan').length, 9);
  assert.equal(G.gayaAwal('clay', 'voxel', 'asli'), 'clay');
  assert.equal(G.gayaAwal('ngawur', 'voxel', 'asli'), 'voxel');
  assert.equal(G.gayaAwal(null, null, 'taman'), 'taman');
  assert.equal(G.gayaAwal(null, 'x', 'y'), 'asli');
  assert.equal(G.cariGaya('ngawur').id, 'asli');
});
const A = (await runnerImport(path.join(root, 'src/ai.ts'), { root, configFile: false, cacheDir: path.join(os.tmpdir(), 'kantor-vite'), logLevel: 'error' })).module;
const C = (await runnerImport(path.join(root, 'src/config.ts'), { root, configFile: false, cacheDir: path.join(os.tmpdir(), 'kantor-vite'), logLevel: 'error' })).module;
t('pemimpin mendelegasikan perintah ke agen relevan & override 3D', () => {
  const staff = C.AGEN.map(A.hydrateAgentProfile);
  const all = [A.PEMIMPIN_DEFAULT, ...staff];
  const desks = O.officeDesks(1, '22:00', false, all, C.LAPORAN, {
    pemimpin: { activity: 'kerja', label: 'membagi tugas…', bubble: 'Cek kas' },
  });
  assert.equal(desks.length, 10);
  assert.equal(desks[0].doing.activity, 'kerja');
  assert.equal(desks[0].bubble, 'Cek kas');
});
console.log(`${n} tes lulus`);
