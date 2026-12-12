/**
 * Uji butir checklist GitHub issue #18 poin 3 (Katalog Agen) dan poin 4 (Kantor 3D).
 * Jalankan: node scripts/test-issue18-poin-3-4.mjs  (dari folder frontend)
 *
 * Butir yang perlu browser asli (FPS, error console) ditandai TIDAK DIUJI.
 * Butir yang belum ada di UI ditandai CELAH.
 */
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("./ts-loader.mjs", import.meta.url);

const { CATALOG_AGENTS } = await import(
  "../components/dashboard/katalog-agent/agentCatalog.ts"
);
const { matchesQuery, filterAgents, countByCategory } = await import(
  "../components/dashboard/katalog-agent/filter.ts"
);
const { AGEN, PEMIMPIN_AGEN, RUANGAN } = await import(
  "../components/office/config.ts"
);
const { officeDesks, isNight, timePhase, agentDoing } = await import(
  "../components/office/office.ts"
);
const { agentCodeToOfficeKey } = await import("../lib/orchestrator/index.ts");

const rows = [];
const ok = (label, detail = "") => rows.push({ status: "LULUS", label, detail });
const gap = (label, detail) => rows.push({ status: "CELAH", label, detail });
const skip = (label, detail) => rows.push({ status: "TIDAK DIUJI", label, detail });

/** fn mengembalikan true = lulus, atau teks alasan = celah. */
function check(label, fn, passDetail = "") {
  try {
    const result = fn();
    if (result === true) ok(label, passDetail);
    else gap(label, typeof result === "string" ? result : passDetail);
  } catch (error) {
    gap(label, `Error: ${error.message}`);
  }
}

const KATEGORI = ["Manajemen", "Keuangan", "Operasional", "Pemasaran", "Analisis"];
const label = (list) => list.map((a) => a.nama).join(", ") || "(kosong)";

/* ============================ POIN 3: KATALOG AGEN ============================ */

check(
  "Kartu menampilkan 3 agent aktif + agent coming soon",
  () => {
    const aktif = CATALOG_AGENTS.filter((a) => a.defaultActive).length;
    return `Katalog berisi ${CATALOG_AGENTS.length} agent (${aktif} aktif). Tidak ada kartu atau status "coming soon" di katalog.`;
  }
);

check(
  "Filter kategori bekerja benar",
  () => {
    const salah = [];
    for (const kategori of KATEGORI) {
      const hasil = filterAgents(CATALOG_AGENTS, kategori, "");
      if (hasil.length === 0) salah.push(`${kategori}: kosong`);
      if (hasil.some((a) => a.kategori !== kategori))
        salah.push(`${kategori}: tercampur kategori lain`);
    }
    const jumlah = countByCategory(CATALOG_AGENTS, ["Semua", ...KATEGORI], "");
    if (jumlah.Semua !== CATALOG_AGENTS.length)
      salah.push(`jumlah Semua ${jumlah.Semua} != ${CATALOG_AGENTS.length}`);
    return salah.length ? salah.join("; ") : true;
  },
  `5 kategori berisi dan tidak tercampur. Jumlah pill: ${KATEGORI.map(
    (k) => `${k}=${CATALOG_AGENTS.filter((a) => a.kategori === k).length}`
  ).join(", ")}`
);

check("Filter status Aktif/Tidak bekerja benar", () => {
  return "Tidak ada kontrol filter status. Katalog hanya memisah kartu menjadi dua bagian (Agent Aktif / Agent Tidak Aktif) tanpa tombol filter Aktif/Tidak.";
});

check(
  "Pencarian tidak sensitif huruf besar/kecil",
  () => {
    const salah = [];
    for (const [besar, kecil] of [
      ["KASIR", "kasir"],
      ["Akuntan", "akuntan"],
      ["POSTER", "poster"],
      ["Stok", "stok"],
    ]) {
      const a = filterAgents(CATALOG_AGENTS, "Semua", besar).map((x) => x.id);
      const b = filterAgents(CATALOG_AGENTS, "Semua", kecil).map((x) => x.id);
      if (a.length === 0) salah.push(`"${besar}" tidak menemukan apa pun`);
      if (a.join() !== b.join()) salah.push(`"${besar}" != "${kecil}"`);
    }
    return salah.length ? salah.join("; ") : true;
  },
  'Uji "KASIR", "Akuntan", "POSTER", "Stok" menghasilkan daftar yang sama dengan huruf kecil.'
);

check(
  'Pencarian tanpa hasil menampilkan pesan "tidak ditemukan"',
  () => {
    const hasil = filterAgents(CATALOG_AGENTS, "Semua", "zzz-tidak-ada");
    if (hasil.length !== 0) return `Harusnya 0 hasil, dapat ${hasil.length}`;
    const sumber = readFileSync(
      new URL("../components/dashboard/KatalogAgentContent.tsx", import.meta.url),
      "utf8"
    );
    if (!sumber.includes("Tidak ada agent yang cocok"))
      return "Teks empty state tidak ada di komponen.";
    return true;
  },
  'Pencarian "zzz-tidak-ada" = 0 hasil; empty state "Tidak ada agent yang cocok" + tombol "Tampilkan semua agent" ada di komponen.'
);

check(
  "Kombinasi filter + pencarian menghasilkan data yang tepat",
  () => {
    const hasil = filterAgents(CATALOG_AGENTS, "Pemasaran", "poster");
    if (hasil.length === 0) return 'Kombinasi "Pemasaran" + "poster" kosong.';
    if (hasil.some((a) => a.kategori !== "Pemasaran"))
      return "Ada agent di luar kategori Pemasaran.";
    if (hasil.some((a) => !matchesQuery(a, "poster")))
      return "Ada hasil yang tidak cocok kata kunci.";
    const kosong = filterAgents(CATALOG_AGENTS, "Keuangan", "poster");
    if (kosong.length !== 0) return "Kombinasi yang seharusnya kosong malah berisi.";
    return true;
  },
  `"Pemasaran" + "poster" = ${label(
    filterAgents(CATALOG_AGENTS, "Pemasaran", "poster")
  )}; "Keuangan" + "poster" = 0 hasil.`
);

check(
  "Reset filter mengembalikan semua agent",
  () => {
    const hasil = filterAgents(CATALOG_AGENTS, "Semua", "");
    if (hasil.length !== CATALOG_AGENTS.length)
      return `${hasil.length} agent, harusnya ${CATALOG_AGENTS.length}`;
    const jumlah = countByCategory(CATALOG_AGENTS, ["Semua", ...KATEGORI], "");
    if (jumlah.Semua !== CATALOG_AGENTS.length) return "Jumlah pill Semua salah.";
    return true;
  },
  `${CATALOG_AGENTS.length} agent kembali tampil setelah reset.`
);

/* ============================ POIN 4: KANTOR 3D ============================ */

check(
  "Ruangan terbuka sesuai agent yang aktif",
  () => {
    const aktif = ["kasir", "analis"];
    const subset = AGEN.filter((a) => aktif.includes(a.key));
    const desks = officeDesks(1, "10:00", true, [PEMIMPIN_AGEN, ...subset], {});
    const keys = desks.map((d) => d.desk.key).sort();
    const harap = ["analis", "kasir", "pemimpin"];
    if (keys.join() !== harap.join())
      return `Meja muncul: ${keys.join(", ")}; harusnya ${harap.join(", ")}`;
    const ruangan = new Set(RUANGAN.map((r) => r.key));
    const salahRuang = desks.filter((d) => !ruangan.has(d.desk.room));
    if (salahRuang.length) return "Ada meja dengan ruangan tidak dikenal.";
    return true;
  },
  "Hanya agen aktif yang punya meja/karakter (uji: kasir + analis + pemimpin = 3 meja). Catatan: dinding/ruangan 3D selalu digambar; yang mengikuti status aktif adalah meja & karakter."
);

check(
  "Sinkron dengan filter status di Katalog Agen (F-35)",
  () => {
    const kode = [
      "manager",
      "kasir_agent",
      "akuntan_agent",
      "gudang_agent",
      "penjadwal_agent",
      "copywriter_agent",
      "promo_agent",
      "balas_chat_agent",
      "analis_agent",
    ];
    const hasil = kode.map((c) => agentCodeToOfficeKey(c));
    const harap = ["pemimpin", ...AGEN.map((a) => a.key)];
    if (hasil.join() !== harap.join())
      return `Pemetaan kode agen salah: ${hasil.join(", ")}`;
    const sumber = readFileSync(
      new URL("../components/office/OfficeView.tsx", import.meta.url),
      "utf8"
    );
    if (!sumber.includes("item.is_active"))
      return "Kantor 3D tidak membaca is_active dari katalog.";
    return true;
  },
  "Semua 9 kode agen memetakan ke kunci kantor yang benar; OfficeView memfilter AGEN dengan is_active dari katalog (agent yang sama dengan status aktif di Katalog)."
);

check(
  "Karakter tiap agent berbeda (aksesoris/warna)",
  () => {
    const semua = [PEMIMPIN_AGEN, ...AGEN];
    const tampilan = new Set(
      semua.map(
        (a) =>
          `${a.tampilan?.gender}|${a.tampilan?.rambut}|${a.tampilan?.warnaKulit}|${(a.tampilan?.aksesoris ?? []).join(",")}`
      )
    );
    if (tampilan.size !== semua.length)
      return `Hanya ${tampilan.size} tampilan unik dari ${semua.length} agent.`;
    const warna = new Set(semua.map((a) => a.warna.toLowerCase()));
    if (warna.size !== semua.length) return "Ada warna baju yang kembar.";
    return true;
  },
  `9 agent punya kombinasi gender/rambut/warna kulit/aksesoris unik dan 9 warna baju berbeda.`
);

check(
  "Bubble chat berubah realtime saat agent bekerja",
  () => {
    const tanpa = officeDesks(1, "10:00", true, [PEMIMPIN_AGEN], {});
    if (tanpa[0].doing.activity === "kerja") return "Kondisi awal tidak standby.";
    const dengan = officeDesks(1, "10:00", true, [PEMIMPIN_AGEN], {}, {
      pemimpin: {
        activity: "kerja",
        label: "mendelegasikan tugas ke kasir…",
        bubble: "Nota #12 sudah tercatat",
      },
    });
    if (dengan[0].doing.activity !== "kerja")
      return "Override aktivitas tidak terpakai.";
    if (dengan[0].bubble !== "Nota #12 sudah tercatat")
      return "Bubble tidak ikut berubah.";
    if (dengan[0].doing.label !== "mendelegasikan tugas ke kasir…")
      return "Label aktivitas tidak berubah.";
    return true;
  },
  "Override live (activity/label/bubble) langsung mengganti isi bubble dan label agen. Tampilan visual di layar belum dilihat."
);

check(
  "Pencahayaan siang/malam sesuai jam kerja",
  () => {
    const harap = [
      ["07:00", "pagi", false],
      ["10:00", "pagi", false],
      ["12:00", "siang", false],
      ["16:00", "sore", false],
      ["19:00", "malam", true],
      ["23:30", "malam", true],
      ["05:00", "malam", true],
    ];
    const salah = [];
    for (const [jam, fase, gelap] of harap) {
      if (timePhase(jam) !== fase) salah.push(`${jam} fase ${timePhase(jam)} != ${fase}`);
      if (isNight(jam) !== gelap) salah.push(`${jam} isNight salah`);
    }
    if (agentDoing("kasir", 1, "23:30", false).activity !== "pulang")
      salah.push("Agen tidak pulang di luar jam kerja");
    return salah.length ? salah.join("; ") : true;
  },
  "Fase pagi/siang/sore/malam dan batas malam (>=18:30 atau <06:00) benar; di luar jam kerja agen berstatus pulang. Kecerahan lampu di layar belum dilihat."
);

skip(
  "Waktu muat dan FPS di laptop spesifikasi rendah dan HP",
  "Butuh browser asli dan pengukuran performa di perangkat; tidak bisa diukur dari Node."
);

skip(
  "Tidak ada error di console browser",
  "Butuh browser asli dengan WebGL; tidak ada tool browser di sesi ini."
);

/* ================================ HASIL ================================ */

const lebar = Math.max(...rows.map((r) => r.label.length));
for (const row of rows) {
  console.log(`${row.status.padEnd(12)} ${row.label}`);
  if (row.detail) console.log(`${" ".repeat(13)}${row.detail}`);
}

const hitung = (status) => rows.filter((r) => r.status === status).length;
console.log(
  `\nTotal ${rows.length} butir: ${hitung("LULUS")} lulus, ${hitung(
    "CELAH"
  )} celah, ${hitung("TIDAK DIUJI")} tidak diuji.`
);
