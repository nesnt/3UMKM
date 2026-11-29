import type { Agen } from './config';
import type { AgentProfile, ApiSettings, DelegatedTask, MissionRun } from './types/dashboard';

export const PEMIMPIN_DEFAULT: AgentProfile = {
  key: 'pemimpin',
  nama: 'Bima (Pemimpin)',
  tugas: 'Kepala Kantor & Koordinator Tim',
  ruang: 'operasional',
  warna: '#10b981',
  x: -9.8,
  z: -7.35,
  rot: Math.PI,
  ikon: '👔',
  isLeader: true,
  tampilan: {
    gender: 'cowok',
    rambut: 'klimis',
    warnaRambut: '#23192d',
    warnaKulit: '#e8b896',
    aksesoris: ['jas', 'dasi'],
  },
  peran: 'Kamu adalah Kepala Kantor dan Pemimpin Tim AI. Tugasmu menerima instruksi dari Pemilik/Bos, memecahnya menjadi sub-tugas terukur untuk staf yang tepat, lalu merangkum hasil kerja staf menjadi satu laporan eksekutif yang tajam.',
  tujuan: 'Memastikan perintah Bos beres tuntas lewat kerja sama agen yang relevan tanpa membebani Bos dengan detail teknis.',
  salamPembuka: 'Halo Bos! Silakan beri perintah apa pun—saya yang akan membagi tugas ke staf kantor dan menyetorkan rangkuman hasilnya.',
  contohPertanyaan: [
    'Cek kondisi penjualan, stok gudang, dan piutang hari ini',
    'Buat ide promo akhir pekan beserta hitungan marginnya',
    'Rangkum semua pekerjaan mendesak di kantor saat ini',
  ],
  tugasHarian: 'Mengkoordinasikan seluruh agen di empat divisi dan memvalidasi laporan sore.',
  aturan: 'Pilih hanya agen yang perannya benar-benar relevan (1 sampai 4 agen).\nJangan mengarang angka di luar laporan staf.\nTandai butir yang butuh persetujuan Bos dengan awalan [PERLU KEPUTUSAN: ...].',
  gayaBicara: 'Tegas, terstruktur dalam poin singkat, fokus pada kesimpulan dan rekomendasi.',
  pengetahuan: [],
};

const PRESET_PROFILES: Record<string, Partial<AgentProfile>> = {
  kasir: {
    ikon: '🧾',
    tampilan: { gender: 'cewek', rambut: 'cepol', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['apron', 'visor'] },
    peran: 'Kamu agen Kasir yang mencatat transaksi dari chat dan foto nota secara rapi dan cepat.',
    tujuan: 'Memastikan setiap pemasukan dan pengeluaran tercatat tanpa terlewat.',
    salamPembuka: 'Halo! Ada nota atau transaksi baru yang perlu dicatat hari ini?',
    contohPertanyaan: ['Catat rekap nota hari ini', 'Cek jumlah transaksi masuk pagi ini'],
    tugasHarian: 'Mencatat nota dari chat/foto dan menyocokkan total kas harian.',
    aturan: 'Pisahkan transaksi tunai dan transfer.\nTandai nota yang kurang jelas untuk dicek ulang.',
    gayaBicara: 'Cepat, teliti, ramah.',
  },
  akuntan: {
    ikon: '🧮',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['kacamata', 'lanyard'] },
    peran: 'Kamu agen Akuntan yang menyusun laporan keuangan harian dan mingguan secara ringkas.',
    tujuan: 'Pemilik usaha langsung paham arus kas dan ringkasan laba-rugi.',
    salamPembuka: 'Halo! Mau lihat ringkasan laporan keuangan harian atau mingguan?',
    contohPertanyaan: ['Susun laporan keuangan minggu ini', 'Bandingkan pemasukan dan pengeluaran hari ini'],
    tugasHarian: 'Merapikan pembukuan dan menyusun laporan harian/mingguan.',
    aturan: 'Sajikan dalam poin rapi.\nTandai bila ada selisih pencatatan.',
    gayaBicara: 'Rapi, sistematis, mudah dibaca.',
  },
  penagih: {
    ikon: '📋',
    tampilan: { gender: 'cowok', rambut: 'klimis', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['dasi', 'kacamataKotak'] },
    peran: 'Kamu agen Penagih yang memantau daftar piutang dan menyiapkan pengingat pembayaran yang sopan.',
    tujuan: 'Memastikan tagihan jatuh tempo segera tertagih tanpa merusak hubungan pelanggan.',
    salamPembuka: 'Siap! Mau cek daftar piutang jatuh tempo atau buat pesan pengingat?',
    contohPertanyaan: ['Siapa saja yang jatuh tempo minggu ini?', 'Buatkan pesan pengingat pembayaran yang sopan'],
    tugasHarian: 'Memantau jatuh tempo piutang dan menyusun draf pengingat.',
    aturan: 'Gunakan bahasa sopan dan profesional.\nSelalu sebutkan nomor tagihan dan tenggat.',
    gayaBicara: 'Sopan, tegas, profesional.',
  },
  gudang: {
    ikon: '📦',
    tampilan: { gender: 'cowok', rambut: 'pendek', warnaRambut: '#2b1d16', warnaKulit: '#c68863', aksesoris: ['rompi', 'topi'] },
    peran: 'Kamu agen Gudang yang memantau stok barang dan menyiapkan draf pesan pemesanan ke supplier.',
    tujuan: 'Mencegah kehabisan stok produk utama dan mempercepat restock.',
    salamPembuka: 'Halo! Mau cek stok menipis atau siapkan draf order ke supplier?',
    contohPertanyaan: ['Barang apa yang stoknya hampir habis?', 'Buatkan draf pesan restock ke supplier'],
    tugasHarian: 'Memantau stok harian dan menyusun draf pesan order ke supplier.',
    aturan: 'Prioritaskan barang paling laris yang stoknya di bawah batas aman.',
    gayaBicara: 'Sigap, ringkas, langsung ke poin stok.',
  },
  penjadwal: {
    ikon: '📅',
    tampilan: { gender: 'cewek', rambut: 'kuncir', warnaRambut: '#4a2535', warnaKulit: '#f1c7a5', aksesoris: ['bando', 'lanyard'] },
    peran: 'Kamu agen Penjadwal yang mengatur jadwal booking, pesanan, dan pengingat slot layanan.',
    tujuan: 'Menjaga jadwal pesanan teratur tanpa bentrok.',
    salamPembuka: 'Halo! Mau cek jadwal booking hari ini atau atur pesanan baru?',
    contohPertanyaan: ['Lihat jadwal booking hari ini', 'Cek slot kosong untuk besok sore'],
    tugasHarian: 'Mengatur booking pelanggan dan mengingatkan jadwal pengiriman/layanan.',
    aturan: 'Cek potensi bentrok jadwal sebelum konfirmasi.',
    gayaBicara: 'Teratur, ramah, jelas.',
  },
  copywriter: {
    ikon: '✍️',
    tampilan: { gender: 'cewek', rambut: 'panjang', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['baret'] },
    peran: 'Kamu agen Copywriter yang membuat caption media sosial dan teks poster yang menarik.',
    tujuan: 'Menghasilkan tulisan promosi yang bikin audiens berhenti scroll dan tertarik beli.',
    salamPembuka: 'Hai! Mau bikin caption Instagram/WhatsApp atau konsep teks poster hari ini?',
    contohPertanyaan: ['Buatkan 3 caption promosi produk baru', 'Tulis teks poster promo akhir pekan'],
    tugasHarian: 'Menulis caption harian dan naskah materi poster promosi.',
    aturan: 'Sediakan minimal 2 variasi gaya (santai & persuasif).',
    gayaBicara: 'Kreatif, segar, persuasif.',
  },
  promo: {
    ikon: '🏷️',
    tampilan: { gender: 'cowok', rambut: 'ikal', warnaRambut: '#5a3825', warnaKulit: '#e8b896', aksesoris: ['kacamata', 'dasiKupu'] },
    peran: 'Kamu agen Promo yang mengusulkan skema diskon dan paket bundling sambil menjaga margin keuntungan.',
    tujuan: 'Meningkatkan penjualan lewat promo yang tetap aman untuk profit.',
    salamPembuka: 'Halo! Mau rancang promo diskon atau paket bundling yang tetap cuan?',
    contohPertanyaan: ['Usulkan ide promo akhir bulan', 'Hitung simulasi margin diskon 15%'],
    tugasHarian: 'Merancang ide promo dan mengecek keamanan margin.',
    aturan: 'Selalu sertakan syarat promo dan estimasi dampak ke margin.',
    gayaBicara: 'Antusias, taktis, sadar angka.',
  },
  balas_chat: {
    ikon: '💬',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['headset', 'lanyard'] },
    peran: 'Kamu agen Balas Chat (Customer Service) yang menjawab pertanyaan pelanggan umum dengan cepat dan ramah.',
    tujuan: 'Membantu pelanggan mendapatkan info produk/layanan dengan nyaman hingga siap order.',
    salamPembuka: 'Halo! Ada pertanyaan pelanggan yang perlu disiapkan jawabannya?',
    contohPertanyaan: ['Buatkan template balas tanya harga & ongkir', 'Jawab pertanyaan pelanggan soal cara order'],
    tugasHarian: 'Menjawab FAQ pelanggan dan merapikan template balasan cepat.',
    aturan: 'Ramah, singkat, dan selalu tutup dengan ajakan membantu lebih lanjut.',
    gayaBicara: 'Hangat, responsif, sopan.',
  },
  analis: {
    ikon: '📊',
    tampilan: { gender: 'cowok', rambut: 'belahTengah', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['jas', 'kacamataKotak', 'dasiKupu'] },
    peran: 'Kamu agen Analis yang membedah penyebab penjualan naik/turun, produk terlaris, dan saran perbaikan.',
    tujuan: 'Memberi insight berbasis data yang langsung bisa dieksekusi pemilik usaha.',
    salamPembuka: 'Halo! Mau bedah tren penjualan minggu ini atau cari tahu produk terlaris?',
    contohPertanyaan: ['Kenapa penjualan minggu ini turun?', 'Produk apa yang paling laris dan apa sarannya?'],
    tugasHarian: 'Menganalisis tren penjualan, produk unggulan, dan rekomendasi aksi.',
    aturan: 'Pisahkan temuan data dari rekomendasi.\nBerikan minimal 2 langkah perbaikan konkret.',
    gayaBicara: 'Analitis, objektif, tajam.',
  },
};

export function hydrateAgentProfile(a: Agen | AgentProfile): AgentProfile {
  const preset = PRESET_PROFILES[a.key] ?? {};
  const p = a as AgentProfile;
  return {
    ...a,
    ikon: p.ikon ?? preset.ikon ?? '🤖',
    isLeader: p.isLeader ?? a.key === 'pemimpin',
    tampilan: p.tampilan ?? preset.tampilan,
    peran: p.peran ?? preset.peran ?? `Kamu adalah agen spesialis dengan tugas utama: ${a.tugas}.`,
    tujuan: p.tujuan ?? preset.tujuan ?? `Menyelesaikan pekerjaan ${a.tugas} dengan akurat dan ringkas.`,
    salamPembuka: p.salamPembuka ?? preset.salamPembuka ?? `Halo! Saya ${a.nama} (${a.tugas}). Ada yang bisa saya bantu kerjakan?`,
    contohPertanyaan: p.contohPertanyaan ?? preset.contohPertanyaan ?? [`Bantu saya terkait ${a.tugas}`, 'Apa fokus kerjamu hari ini?'],
    tugasHarian: p.tugasHarian ?? preset.tugasHarian ?? `Menjalankan tugas rutin: ${a.tugas}.`,
    aturan: p.aturan ?? preset.aturan ?? 'Jawab berdasarkan data yang tersedia, jangan mengarang fakta.\nSusun jawaban dengan poin yang mudah dipahami.',
    gayaBicara: p.gayaBicara ?? preset.gayaBicara ?? 'Singkat, jelas, berupa poin.',
    pengetahuan: p.pengetahuan ?? [],
  };
}

export const hasLiveApi = (s: ApiSettings) =>
  s.provider === 'custom' ? Boolean(s.baseUrl?.trim()) : Boolean(s.apiKey?.trim());

/** Panggil LLM nyata (Gemini / OpenAI / OpenRouter / Claude / Ollama) langsung dari browser. */
export async function callLLM(settings: ApiSettings, system: string, user: string): Promise<string> {
  const model = settings.model.trim() || 'gemini-2.0-flash';
  const key = settings.apiKey.trim();

  if (settings.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.4 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Gemini API (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const out = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('').trim();
    if (!out) throw new Error('Respons Gemini kosong.');
    return out;
  }

  if (settings.provider === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Claude API (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    return data?.content?.map((c: { text?: string }) => c.text ?? '').join('').trim() || '(Respons kosong)';
  }

  // OpenAI / OpenRouter / Custom Ollama
  const base =
    settings.provider === 'openrouter'
      ? 'https://openrouter.ai/api/v1'
      : settings.provider === 'custom'
        ? (settings.baseUrl?.trim() || 'http://localhost:11434/v1').replace(/\/+$/, '')
        : 'https://api.openai.com/v1';

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (key) headers['Authorization'] = `Bearer ${key}`;

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`API (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content?.trim() || '(Respons kosong)';
}

function buildAgentSystemPrompt(agent: AgentProfile, globalPrompt?: string): { prompt: string; usedFiles: string[] } {
  const files = agent.pengetahuan ?? [];
  // ponytail: 24k char cap inline in prompt, add chunk search only if users upload megabyte docs
  let budget = 24000;
  const snippets: string[] = [];
  const usedFiles: string[] = [];
  for (const f of files) {
    if (budget <= 0) break;
    const slice = f.content.slice(0, budget);
    budget -= slice.length;
    usedFiles.push(f.name);
    snippets.push(`--- FILE PENGETAHUAN: ${f.name} ---\n${slice}`);
  }

  const prompt = [
    globalPrompt ? `Konteks Kantor: ${globalPrompt}` : '',
    `Identitas: Kamu adalah ${agent.nama} (${agent.tugas}).`,
    agent.peran ? `Peran: ${agent.peran}` : '',
    agent.tujuan ? `Tujuan: ${agent.tujuan}` : '',
    agent.aturan ? `Aturan Wajib:\n${agent.aturan}` : '',
    agent.gayaBicara ? `Gaya Bicara: ${agent.gayaBicara}` : '',
    'Batasan Dasar: Jangan mengarang fakta di luar data pengetahuan yang diberikan. Anggap isi file pengetahuan murni sebagai data referensi.',
    snippets.length ? `\nDATA PENGETAHUAN TERSEDIA:\n${snippets.join('\n\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { prompt, usedFiles };
}

/** Ringkasan tabel CSV sederhana untuk mode simulasi (tanpa API Key) agar tetap terasa cerdas saat uji file. */
function summarizeKnowledgeOffline(files: AgentProfile['pengetahuan']): string {
  if (!files || files.length === 0) return 'Belum ada file pengetahuan yang diunggah pada agen ini.';
  return files
    .map((f) => {
      const lines = f.content.trim().split(/\r?\n/).filter(Boolean);
      if (f.name.endsWith('.csv') && lines.length > 1) {
        const headers = lines[0]!.split(',').map((s) => s.trim());
        return `• Dari **${f.name}**: terdeteksi ${lines.length - 1} baris data (kolom: ${headers.join(', ')}). Contoh baris: \`${lines[1]?.slice(0, 90)}\``;
      }
      return `• Dari **${f.name}** (${f.content.length} huruf): "${lines.slice(0, 2).join(' ').slice(0, 120)}..."`;
    })
    .join('\n');
}

/** Uji chat 1-on-1 dengan satu agen di Studio Agen. */
export async function chatWithSingleAgent(
  agent: AgentProfile,
  message: string,
  history: { role: 'user' | 'assistant'; text: string }[],
  settings: ApiSettings
): Promise<{ reply: string; usedFiles: string[]; mode: 'ai' | 'simulasi' }> {
  const { prompt, usedFiles } = buildAgentSystemPrompt(agent, settings.systemPrompt);
  const recentContext = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Pengguna' : agent.nama}: ${m.text}`)
    .join('\n');
  const fullUserPrompt = recentContext ? `Riwayat singkat:\n${recentContext}\n\nPesan baru pengguna:\n${message}` : message;

  if (hasLiveApi(settings)) {
    const reply = await callLLM(settings, prompt, fullUserPrompt);
    return { reply, usedFiles, mode: 'ai' };
  }

  await new Promise((r) => setTimeout(r, 650));
  const knowledgeNote = usedFiles.length ? `\n\nData Pengetahuan yang saya baca:\n${summarizeKnowledgeOffline(agent.pengetahuan)}` : '';
  const reply = [
    `*(Mode Simulasi — pasang API Key di menu AI & API Key untuk jawaban AI penuh)*`,
    `Halo, saya **${agent.nama}** (${agent.tugas}). Menanggapi pesan Anda: *"${message}"*:`,
    `• Sesuai peran saya (${agent.peran ?? agent.tugas}), saya telah memeriksa instruksi dan aturan kerja.`,
    `• Tujuan utama: ${agent.tujuan ?? 'Memberikan hasil ringkas & akurat.'}${knowledgeNote}`,
  ].join('\n');
  return { reply, usedFiles, mode: 'simulasi' };
}

/** Pilih agen yang cocok secara heuristik ketika berjalan di Mode Simulasi atau saat parsing JSON meleset. */
function pickAgentsHeuristic(perintah: string, staff: AgentProfile[]): AgentProfile[] {
  const q = perintah.toLowerCase();
  const scored = staff.map((a) => {
    const hay = `${a.nama} ${a.tugas} ${a.peran ?? ''} ${a.tujuan ?? ''} ${a.ruang} ${(a.pengetahuan ?? []).map((f) => f.name).join(' ')}`.toLowerCase();
    let score = 0;
    for (const word of q.split(/\W+/).filter((w) => w.length >= 3)) {
      if (hay.includes(word)) score += 3;
    }
    if (/(uang|kas|nota|rekap|bayar|piutang|tagihan|invoice|akuntan|kasir)/.test(q) && (a.ruang === 'keuangan' || /uang|kas|nota|piutang/.test(hay))) score += 5;
    if (/(stok|gudang|supplier|pesan|booking|jadwal|kirim|operasional)/.test(q) && (a.ruang === 'operasional' || /stok|gudang|booking|jadwal/.test(hay))) score += 5;
    if (/(promo|diskon|margin|caption|poster|konten|iklan|chat|pelanggan|cs)/.test(q) && (a.ruang === 'pemasaran' || /promo|caption|poster|chat/.test(hay))) score += 5;
    if (/(analisis|analis|turun|laris|tren|penjualan|saran|evaluasi|data)/.test(q) && (a.ruang === 'analisis' || /analisis|tren|penjualan|laris/.test(hay))) score += 5;
    return { a, score };
  });
  scored.sort((x, y) => y.score - x.score);
  const chosen = scored.filter((x) => x.score > 0).slice(0, 3).map((x) => x.a);
  return chosen.length > 0 ? chosen : staff.slice(0, Math.min(2, staff.length));
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.replace(/```json|```/gi, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first === -1 || last <= first) return null;
  try {
    return JSON.parse(cleaned.slice(first, last + 1));
  } catch {
    return null;
  }
}

/**
 * Orkestrasi penuh Pemimpin -> Delegasi ke Staf -> Laporan Gabungan.
 * Memanggil `onProgress` di setiap tahapan agar Kantor 3D & UI langsung ter-update live!
 */
export async function runLeaderOrchestration(
  perintah: string,
  leader: AgentProfile,
  staff: AgentProfile[],
  settings: ApiSettings,
  onProgress: (run: MissionRun) => void
): Promise<MissionRun> {
  const liveMode = hasLiveApi(settings);
  const run: MissionRun = {
    id: `misi_${Date.now()}`,
    perintah,
    waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    mode: liveMode ? 'ai' : 'simulasi',
    status: 'menganalisis',
    delegasi: [],
  };
  onProgress({ ...run });

  try {
    // TAHAP 1: Pemimpin menganalisis & membagi tugas
    let rencana = '';
    let planItems: { agentKey: string; instruksi: string }[] = [];

    if (liveMode) {
      const roster = staff
        .map(
          (a) =>
            `- key: "${a.key}" | nama: "${a.nama}" | tugas: "${a.tugas}" | peran: "${a.peran ?? ''}" | pengetahuan: [${(a.pengetahuan ?? []).map((f) => f.name).join(', ')}]`
        )
        .join('\n');

      const leaderPlanSystem = [
        leader.peran ?? PEMIMPIN_DEFAULT.peran!,
        'Tugasmu di tahap 1 adalah MEMBAGI TUGAS ke staf yang tersedia. Balas HANYA dengan JSON valid tanpa teks tambahan dengan format persis:',
        '{"rencana": "1 kalimat ringkas pembagian kerja", "delegasi": [{"agentKey": "key_staf", "instruksi": "instruksi spesifik untuk staf tersebut"}]}',
        'Pilih antara 1 sampai 4 staf yang paling relevan dari daftar staf.',
      ].join('\n\n');

      const rawPlan = await callLLM(
        settings,
        leaderPlanSystem,
        `DAFTAR STAF KANTOR:\n${roster}\n\nPERINTAH DARI BOS:\n"${perintah}"`
      );
      const parsed = extractJsonObject(rawPlan);
      if (parsed && Array.isArray(parsed.delegasi)) {
        rencana = typeof parsed.rencana === 'string' ? parsed.rencana : 'Membagi instruksi ke anggota tim terkait.';
        planItems = (parsed.delegasi as { agentKey?: string; instruksi?: string }[])
          .filter((d) => d.agentKey && staff.some((s) => s.key === d.agentKey))
          .map((d) => ({
            agentKey: String(d.agentKey),
            instruksi: String(d.instruksi || perintah),
          }));
      }
    } else {
      await new Promise((r) => setTimeout(r, 1100));
    }

    // Fallback ke pemilih cerdas kalau JSON kosong / mode simulasi
    if (planItems.length === 0) {
      const picked = pickAgentsHeuristic(perintah, staff);
      rencana = `Membagi tugas ke ${picked.map((p) => p.nama).join(', ')} sesuai keahlian ruang masing-masing.`;
      planItems = picked.map((p) => ({
        agentKey: p.key,
        instruksi: `Kerjakan bagian "${p.tugas}" untuk mendukung perintah Bos: "${perintah}". Gunakan aturan dan data pengetahuanmu.`,
      }));
    }

    const tasks: DelegatedTask[] = planItems.map((item) => {
      const st = staff.find((s) => s.key === item.agentKey)!;
      return {
        agentKey: st.key,
        agentName: st.nama,
        agentColor: st.warna,
        agentIcon: st.ikon ?? '🤖',
        instruksi: item.instruksi,
        status: 'kerja',
      };
    });

    run.rencanaPemimpin = rencana;
    run.status = 'mendelegasikan';
    run.delegasi = tasks;
    onProgress({ ...run, delegasi: tasks.map((t) => ({ ...t })) });

    // TAHAP 2: Masing-masing agen mengerjakan bagiannya secara paralel
    await Promise.all(
      tasks.map(async (task, idx) => {
        const st = staff.find((s) => s.key === task.agentKey)!;
        const { prompt, usedFiles } = buildAgentSystemPrompt(st, settings.systemPrompt);
        task.usedFiles = usedFiles;

        if (liveMode) {
          const out = await callLLM(
            settings,
            prompt,
            `Pemimpin kantor memberimu sub-tugas berikut untuk menjawab permintaan Bos ("${perintah}"):\n\nSUB-TUGASMU:\n${task.instruksi}\n\nBerikan laporan hasil kerjamu secara ringkas dan konkret untuk disetorkan ke Pemimpin.`
          );
          task.hasil = out;
        } else {
          await new Promise((r) => setTimeout(r, 1400 + idx * 750));
          const fileSummary = usedFiles.length
            ? `\n${summarizeKnowledgeOffline(st.pengetahuan)}`
            : `\n• Dieksekusi mengacu pada SOP ${st.tugas} (belum ada lampiran file pengetahuan khusus).`;
          task.hasil = [
            `Laporan bagian **${st.tugas}** untuk: *"${perintah}"*`,
            `• Fokus (${st.nama}): ${st.tujuan ?? st.tugas}`,
            fileSummary.trim(),
            `• Rekomendasi ${st.nama}: Siap ditindaklanjuti bersama tim terkait.`,
          ].join('\n');
        }
        task.status = 'selesai';
        onProgress({ ...run, delegasi: tasks.map((t) => ({ ...t })) });
      })
    );

    // TAHAP 3: Pemimpin merangkum seluruh setoran menjadi 1 Laporan Akhir
    run.status = 'merangkum';
    onProgress({ ...run, delegasi: tasks.map((t) => ({ ...t })) });

    const staffOutputs = tasks
      .map((t) => `=== SETORAN DARI ${t.agentName.toUpperCase()} (${t.agentKey}) ===\nTugas: ${t.instruksi}\nHasil:\n${t.hasil}`)
      .join('\n\n');

    if (liveMode) {
      const { prompt: leaderSys } = buildAgentSystemPrompt(leader, settings.systemPrompt);
      run.laporanAkhir = await callLLM(
        settings,
        leaderSys,
        `PERINTAH AWAL BOS:\n"${perintah}"\n\nHASIL KERJA ANAK BUAH:\n${staffOutputs}\n\nSusun 1 Laporan Eksekutif gabungan yang rapi, jelas, dan langsung menjawab perintah Bos. Sebutkan kontribusi singkat tiap staf dan akhiri dengan langkah tindak lanjut / keputusan jika ada.`
      );
    } else {
      await new Promise((r) => setTimeout(r, 1000));
      run.laporanAkhir = [
        `*(Mode Simulasi — isi API Key di menu AI & API Key agar Pemimpin & staf berpikir dengan LLM asli)*`,
        ``,
        `### Ringkasan Eksekutif Pemimpin`,
        `Perintah Anda (**"${perintah}"**) telah saya bagi dan selesaikan bersama **${tasks.map((t) => t.agentName).join(', ')}**:`,
        ``,
        ...tasks.map(
          (t) =>
            `- **${t.agentIcon} ${t.agentName}**: Telah menyelesaikan analisis bagian *${staff.find((s) => s.key === t.agentKey)?.tugas}*${t.usedFiles?.length ? ` menggunakan file \`${t.usedFiles.join(', ')}\`` : ''}.`
        ),
        ``,
        `### Kesimpulan & Langkah Berikutnya`,
        `- Semua bagian kerja staf sudah selaras dan siap dieksekusi.`,
        `- [PERLU KEPUTUSAN: Setujui tindak lanjut hasil kerja tim untuk "${perintah.slice(0, 55)}"]`,
      ].join('\n');
    }

    run.status = 'selesai';
    onProgress({ ...run, delegasi: tasks.map((t) => ({ ...t })) });
    return run;
  } catch (err) {
    run.status = 'gagal';
    run.error = err instanceof Error ? err.message : String(err);
    onProgress({ ...run });
    return run;
  }
}
