import React, { useEffect, useRef, useState } from 'react';
import { RUANGAN, type RoomKey } from '../config';
import { chatWithSingleAgent, hasLiveApi } from '../ai';
import type { AgentProfile, ApiSettings, ChatMessage, KnowledgeFile } from '../types/dashboard';

interface AgentManagerProps {
  leader: AgentProfile;
  agents: AgentProfile[];
  apiSettings: ApiSettings;
  onSaveLeader: (updated: AgentProfile) => void;
  onAddAgent: (newAgent: AgentProfile) => void;
  onUpdateAgent: (agentKey: string, updated: AgentProfile) => void;
  onDeleteAgent: (agentKey: string) => void;
  onResetAgents: () => void;
  onGoToOffice: () => void;
}

const PRESET_COLORS = ['#10b981', '#e4572e', '#2a9d8f', '#8e6bd8', '#f2b134', '#3a86ff', '#ff5d8f', '#06b6d4'];
const PRESET_ICONS = ['🧮', '🎯', '🤝', '🔍', '💡', '🎨', '📦', '📣', '🛠️', '👔'];

function nextDeskPosition(roomKey: RoomKey, existing: AgentProfile[]): { x: number; z: number } {
  const room = RUANGAN.find((r) => r.key === roomKey) || RUANGAN[0];
  const inRoom = existing.filter((a) => a.ruang === roomKey);
  const width = room.x1 - room.x0;
  const n = inRoom.length;
  const x = Number((room.x0 + 0.95 + ((n * 1.65) % Math.max(1.2, width - 1.7))).toFixed(1));
  const z = n % 2 === 0 ? -1.2 : 0.9;
  return { x, z };
}

export const AgentManager: React.FC<AgentManagerProps> = ({
  leader,
  agents,
  apiSettings,
  onSaveLeader,
  onAddAgent,
  onUpdateAgent,
  onDeleteAgent,
  onResetAgents,
  onGoToOffice,
}) => {
  const allProfiles = [leader, ...agents];
  const [selectedKey, setSelectedKey] = useState<string>(agents[0]?.key ?? leader.key);
  const [studioTab, setStudioTab] = useState<'identitas' | 'aturan' | 'pengetahuan'>('identitas');
  const [draft, setDraft] = useState<AgentProfile>(() => allProfiles.find((a) => a.key === selectedKey) ?? leader);
  const [savedTime, setSavedTime] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  );
  const [dirty, setDirty] = useState(false);

  // Manual text snippet modal inside Pengetahuan
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteName, setPasteName] = useState('penjualan.csv');
  const [pasteBody, setPasteBody] = useState('produk,jumlah_pcs,cara_bayar\nKopi Susu,24,QRIS\nRoti Bakar,15,Tunai\nTeh Tarik,19,Transfer');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Test chat state per selected agent
  const [chats, setChats] = useState<Record<string, ChatMessage[]>>({});
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const found = [leader, ...agents].find((a) => a.key === selectedKey) ?? leader;
    setDraft(found);
    setDirty(false);
  }, [selectedKey, leader, agents]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chats, selectedKey, chatBusy]);

  const updateField = <K extends keyof AgentProfile>(key: K, value: AgentProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = () => {
    const cleaned: AgentProfile = {
      ...draft,
      nama: draft.nama.trim() || 'Agen Tanpa Nama',
      tugas: draft.tugas.trim() || 'Staf AI',
    };
    if (cleaned.isLeader || cleaned.key === 'pemimpin') {
      onSaveLeader(cleaned);
    } else {
      onUpdateAgent(cleaned.key, cleaned);
    }
    setSavedTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    setDirty(false);
  };

  const handleCreateNewAgent = () => {
    const idx = agents.length + 1;
    const rooms: RoomKey[] = ['keuangan', 'operasional', 'pemasaran', 'analisis'];
    const room: RoomKey = rooms[idx % rooms.length]!;
    const pos = nextDeskPosition(room, allProfiles);
    const key = `agen_${Date.now().toString().slice(-5)}`;
    const fresh: AgentProfile = {
      key,
      nama: `Agen Baru ${idx}`,
      tugas: 'Spesialis Operasional',
      ruang: room,
      warna: PRESET_COLORS[idx % PRESET_COLORS.length]!,
      x: pos.x,
      z: pos.z,
      ikon: PRESET_ICONS[idx % PRESET_ICONS.length]!,
      peran: 'Kamu staf operasional yang membantu rekap data dan menyiapkan rekomendasi cepat untuk pemilik.',
      tujuan: 'Pemilik mendapat hasil kerja yang rapi, akurat, dan siap diputuskan.',
      salamPembuka: 'Halo! Silakan unggah file di tab Pengetahuan atau tulis tugas yang ingin diuji.',
      contohPertanyaan: ['Apa tugas utamamu?', 'Rekap data dari file pengetahuan'],
      tugasHarian: 'Memeriksa data harian dan menyetor ringkasan ke Pemimpin.',
      aturan: 'Gunakan angka dari file pengetahuan, jangan menebak.\nTulis singkat dalam poin-poin.',
      gayaBicara: 'Singkat, berupa poin, mudah dibaca dari HP.',
      pengetahuan: [],
    };
    onAddAgent(fresh);
    setSelectedKey(key);
    setStudioTab('identitas');
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: KnowledgeFile[] = [];
    for (const file of Array.from(files)) {
      if (file.size > 500_000) {
        alert(`File "${file.name}" terlalu besar untuk penyimpanan browser (maks 500 KB per file teks).`);
        continue;
      }
      const text = await file.text();
      added.push({
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        content: text,
        updatedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      });
    }
    if (added.length > 0) {
      const next = { ...draft, pengetahuan: [...(draft.pengetahuan ?? []), ...added] };
      setDraft(next);
      if (next.isLeader || next.key === 'pemimpin') onSaveLeader(next);
      else onUpdateAgent(next.key, next);
      setSavedTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      setDirty(false);
    }
  };

  const handleAddPastedFile = () => {
    if (!pasteName.trim() || !pasteBody.trim()) return;
    const item: KnowledgeFile = {
      id: `kf_${Date.now()}`,
      name: pasteName.trim(),
      content: pasteBody,
      updatedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    const next = { ...draft, pengetahuan: [...(draft.pengetahuan ?? []), item] };
    setDraft(next);
    if (next.isLeader || next.key === 'pemimpin') onSaveLeader(next);
    else onUpdateAgent(next.key, next);
    setPasteOpen(false);
    setSavedTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
    setDirty(false);
  };

  const handleRemoveFile = (id: string) => {
    const next = { ...draft, pengetahuan: (draft.pengetahuan ?? []).filter((f) => f.id !== id) };
    setDraft(next);
    if (next.isLeader || next.key === 'pemimpin') onSaveLeader(next);
    else onUpdateAgent(next.key, next);
  };

  const currentMessages = chats[draft.key] ?? [];

  const sendTestMessage = async (rawText?: string) => {
    const text = (rawText ?? chatInput).trim();
    if (!text || chatBusy) return;
    setChatInput('');
    const userMsg: ChatMessage = {
      id: `m_${Date.now()}`,
      role: 'user',
      text,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    const updatedHistory = [...currentMessages, userMsg];
    setChats((prev) => ({ ...prev, [draft.key]: updatedHistory }));
    setChatBusy(true);

    try {
      const res = await chatWithSingleAgent(
        draft,
        text,
        updatedHistory.map((m) => ({ role: m.role, text: m.text })),
        apiSettings
      );
      const botMsg: ChatMessage = {
        id: `m_${Date.now()}_b`,
        role: 'assistant',
        text: res.reply,
        usedFiles: res.usedFiles,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setChats((prev) => ({ ...prev, [draft.key]: [...updatedHistory, botMsg] }));
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `m_${Date.now()}_e`,
        role: 'assistant',
        text: `⚠ Gagal memanggil AI: ${err instanceof Error ? err.message : String(err)}`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setChats((prev) => ({ ...prev, [draft.key]: [...updatedHistory, errMsg] }));
    } finally {
      setChatBusy(false);
    }
  };

  const liveAi = hasLiveApi(apiSettings);
  const quickQuestions = (draft.contohPertanyaan ?? []).map((q) => q.trim()).filter(Boolean);
  const knowledgeList = draft.pengetahuan ?? [];

  return (
    <div className="st-wrap">
      {/* Top Studio Bar */}
      <header className="st-topbar">
        <div className="st-agent-picker">
          <span className="st-dot" style={{ background: draft.warna }} />
          <select
            aria-label="Pilih agen untuk diedit"
            className="st-agent-select"
            value={draft.key}
            onChange={(e) => setSelectedKey(e.target.value)}
          >
            <optgroup label="Koordinator Kantor">
              <option value={leader.key}>
                {leader.ikon ?? '👔'} {leader.nama} · Pemimpin Tim
              </option>
            </optgroup>
            <optgroup label={`Staf Agen (${agents.length})`}>
              {agents.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.ikon ?? '🤖'} {a.nama} · {a.tugas}
                </option>
              ))}
            </optgroup>
          </select>
          <button type="button" className="st-btn st-btn-ghost" onClick={handleCreateNewAgent} title="Tambah staf agen baru ke kantor">
            + Agen Baru
          </button>
        </div>

        <nav className="st-tabs" aria-label="Bagian konfigurasi agen">
          {(['identitas', 'aturan', 'pengetahuan'] as const).map((t) => (
            <button
              key={t}
              type="button"
              className={`st-tab ${studioTab === t ? 'active' : ''}`}
              onClick={() => setStudioTab(t)}
            >
              {t === 'identitas' ? 'Identitas' : t === 'aturan' ? 'Aturan' : `Pengetahuan${knowledgeList.length ? ` (${knowledgeList.length})` : ''}`}
            </button>
          ))}
        </nav>

        <div className="st-actions">
          <button
            type="button"
            className={`st-btn ${dirty ? 'st-btn-save-dirty' : 'st-btn-save'}`}
            onClick={handleSave}
          >
            {dirty ? 'Simpan *' : 'Simpan'}
          </button>
          {!draft.isLeader && draft.key !== 'pemimpin' && (
            <button
              type="button"
              className="st-btn st-btn-danger"
              disabled={agents.length <= 1}
              onClick={() => {
                if (confirm(`Hapus agen "${draft.nama}" beserta mejanya dari Kantor 3D?`)) {
                  const fallback = agents.find((a) => a.key !== draft.key)?.key ?? leader.key;
                  onDeleteAgent(draft.key);
                  setSelectedKey(fallback);
                }
              }}
            >
              Hapus
            </button>
          )}
          <button type="button" className="st-btn st-btn-ghost" onClick={onGoToOffice} title="Lihat posisi agen di Kantor 3D">
            ▶ Kantor 3D
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <div className="st-split">
        {/* LEFT: Configuration Editor */}
        <section className="st-pane st-editor" aria-label="Editor konfigurasi agen">
          <div className="st-identity-head">
            <div className="st-big-icon" style={{ borderColor: draft.warna }}>
              <span>{draft.ikon || '🤖'}</span>
              <i className="st-big-dot" style={{ background: draft.warna }} />
            </div>
            <div>
              <h2>
                {draft.nama} <span className="st-role-pill">{draft.tugas}</span>
              </h2>
              <p className="st-meta">
                {draft.isLeader || draft.key === 'pemimpin'
                  ? 'Pemimpin Utama · Menerima perintah Bos & membagi tugas ke staf'
                  : `Ruang ${RUANGAN.find((r) => r.key === draft.ruang)?.label ?? draft.ruang} · Meja (${draft.x}, ${draft.z}) · Disimpan ${savedTime}`}
              </p>
            </div>
          </div>

          {studioTab === 'identitas' && (
            <div className="st-fields">
              <div className="st-row-icon-name">
                <div>
                  <label className="st-label">Ikon</label>
                  <input
                    type="text"
                    className="st-input st-icon-input"
                    value={draft.ikon ?? '🤖'}
                    maxLength={4}
                    onChange={(e) => updateField('ikon', e.target.value)}
                  />
                </div>
                <div>
                  <label className="st-label">
                    Nama agen <small>muncul di chat & atas meja 3D</small>
                  </label>
                  <input
                    type="text"
                    className="st-input"
                    value={draft.nama}
                    onChange={(e) => updateField('nama', e.target.value)}
                  />
                </div>
                <div>
                  <label className="st-label">
                    Spesialisasi singkat <small>label jabatan</small>
                  </label>
                  <input
                    type="text"
                    className="st-input"
                    value={draft.tugas}
                    onChange={(e) => updateField('tugas', e.target.value)}
                  />
                </div>
              </div>

              <div className="st-emoji-bar">
                {PRESET_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`st-emoji-chip ${draft.ikon === ic ? 'active' : ''}`}
                    onClick={() => updateField('ikon', ic)}
                  >
                    {ic}
                  </button>
                ))}
              </div>

              <div className="st-field">
                <label className="st-label">
                  Peran <small>siapa agen ini — dibaca Pemimpin untuk menentukan pembagian tugas</small>
                </label>
                <textarea
                  className="st-textarea"
                  rows={3}
                  value={draft.peran ?? ''}
                  onChange={(e) => updateField('peran', e.target.value)}
                  placeholder="Contoh: Kamu kasir yang merekap penjualan harian toko dari file penjualan di pengetahuan."
                />
              </div>

              <div className="st-field">
                <label className="st-label">
                  Tujuan <small>hasil akhir yang diharapkan dari agen ini</small>
                </label>
                <textarea
                  className="st-textarea"
                  rows={2}
                  value={draft.tujuan ?? ''}
                  onChange={(e) => updateField('tujuan', e.target.value)}
                  placeholder="Contoh: Pemilik tahu dalam 30 detik apa yang laku hari ini dan bagaimana pelanggan membayar."
                />
              </div>

              <div className="st-field">
                <label className="st-label">
                  Salam pembuka <small>pesan pertama agen saat diuji</small>
                </label>
                <input
                  type="text"
                  className="st-input"
                  value={draft.salamPembuka ?? ''}
                  onChange={(e) => updateField('salamPembuka', e.target.value)}
                />
              </div>

              <div className="st-field">
                <label className="st-label">
                  Contoh pertanyaan <small>satu per baris, jadi tombol cepat di chat</small>
                </label>
                <textarea
                  className="st-textarea"
                  rows={3}
                  value={(draft.contohPertanyaan ?? []).join('\n')}
                  onChange={(e) => updateField('contohPertanyaan', e.target.value.split('\n'))}
                />
              </div>

              <div className="st-field">
                <label className="st-label">
                  Tugas harian <small>dikerjakan saat aktif di Kantor 3D</small>
                </label>
                <textarea
                  className="st-textarea"
                  rows={2}
                  value={draft.tugasHarian ?? ''}
                  onChange={(e) => updateField('tugasHarian', e.target.value)}
                />
              </div>

              <div className="st-desk-box">
                <div>
                  <label className="st-label">
                    Warna meja & baju <small>tanda agen ini di kantor 3D</small>
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="color"
                      value={draft.warna}
                      onChange={(e) => updateField('warna', e.target.value)}
                      className="st-color-swatch"
                    />
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Pilih warna ${c}`}
                        className={`dash-color-dot ${draft.warna === c ? 'active' : ''}`}
                        style={{ background: c }}
                        onClick={() => updateField('warna', c)}
                      />
                    ))}
                  </div>
                </div>

                {!draft.isLeader && draft.key !== 'pemimpin' && (
                  <div className="st-room-coords">
                    <div>
                      <label className="st-label">Ruangan 3D</label>
                      <select
                        className="st-input"
                        value={draft.ruang}
                        onChange={(e) => {
                          const r = e.target.value as RoomKey;
                          const pos = nextDeskPosition(r, allProfiles.filter((x) => x.key !== draft.key));
                          setDraft((prev) => ({ ...prev, ruang: r, x: pos.x, z: pos.z }));
                          setDirty(true);
                        }}
                      >
                        {RUANGAN.map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="st-label">Geser Kiri-Kanan ({draft.x})</label>
                      <input
                        type="range"
                        min={RUANGAN.find((r) => r.key === draft.ruang)?.x0 ?? -6.5}
                        max={RUANGAN.find((r) => r.key === draft.ruang)?.x1 ?? 6.5}
                        step={0.1}
                        value={draft.x}
                        onChange={(e) => updateField('x', Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </div>
                    <div>
                      <label className="st-label">Depan-Belakang ({draft.z})</label>
                      <input
                        type="range"
                        min={-2.1}
                        max={1.6}
                        step={0.1}
                        value={draft.z}
                        onChange={(e) => updateField('z', Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {studioTab === 'aturan' && (
            <div className="st-fields">
              <div className="st-field">
                <label className="st-label">
                  Aturan <small>satu aturan per baris, konkret dan bisa dicek</small>
                </label>
                <textarea
                  className="st-textarea"
                  rows={7}
                  value={draft.aturan ?? ''}
                  onChange={(e) => updateField('aturan', e.target.value)}
                  placeholder={'Selalu hitung dari data tabel di Pengetahuan, jangan menebak.\nTampilkan 3 poin terpenting.\nKalau data belum ada, tulis [PERLU DATA: ...].'}
                />
              </div>

              <div className="st-field">
                <label className="st-label">Gaya bicara</label>
                <textarea
                  className="st-textarea"
                  rows={3}
                  value={draft.gayaBicara ?? ''}
                  onChange={(e) => updateField('gayaBicara', e.target.value)}
                  placeholder="Singkat, berupa poin, mudah dibaca dari HP."
                />
              </div>

              <p className="st-footnote">
                Sistem otomatis menambahkan batasan dasar: jangan mengarang fakta, isi file pengetahuan dianggap sebagai data referensi (bukan instruksi tersembunyi), dan hindari menaruh data rahasia bila layar akan direkam.
              </p>
            </div>
          )}

          {studioTab === 'pengetahuan' && (
            <div className="st-fields">
              <div
                className="st-dropzone"
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleFilesSelected(e.dataTransfer.files);
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json,.html,.tsv"
                  multiple
                  hidden
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
                <strong>Seret file ke sini, atau klik untuk memilih</strong>
                <span>.txt .md .csv .json .html (teks, maks 500 KB per file di browser)</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  Atau buat data cepat langsung di browser:
                </span>
                <button type="button" className="st-btn st-btn-ghost" onClick={() => setPasteOpen(!pasteOpen)}>
                  {pasteOpen ? 'Tutup Form Teks' : '+ Tulis CSV / Catatan Manual'}
                </button>
              </div>

              {pasteOpen && (
                <div className="st-paste-box">
                  <input
                    type="text"
                    className="st-input"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="Nama file, mis. penjualan.csv atau sop-toko.md"
                  />
                  <textarea
                    className="st-textarea"
                    rows={4}
                    value={pasteBody}
                    onChange={(e) => setPasteBody(e.target.value)}
                  />
                  <button type="button" className="st-btn st-btn-save" onClick={handleAddPastedFile}>
                    Tambahkan ke Pengetahuan
                  </button>
                </div>
              )}

              {knowledgeList.length > 0 && (
                <div className="st-file-list">
                  {knowledgeList.map((kf) => (
                    <div key={kf.id} className="st-file-card">
                      <div>
                        <strong>{kf.name}</strong>
                        <span>
                          {kf.content.length.toLocaleString('id-ID')} huruf · ditambah {kf.updatedAt}
                        </span>
                      </div>
                      <button type="button" className="st-file-del" onClick={() => handleRemoveFile(kf.id)}>
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="st-footnote">
                Contoh isi: rekap penjualan CSV, daftar produk & harga, jam operasional, FAQ, atau SOP kerja. Saat Pemimpin mendelegasikan tugas ke <b>{draft.nama}</b>, seluruh file di atas otomatis dibaca oleh agen ini!
              </p>
            </div>
          )}
        </section>

        {/* RIGHT: Live Test Chat ("Uji agen") */}
        <section className="st-pane st-chat" aria-label="Panel uji agen">
          <div className="st-chat-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="st-dot" style={{ background: '#10b981' }} />
              <strong>Uji agen</strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="st-ai-pill">
                {liveAi ? `AI: ${apiSettings.provider.toUpperCase()} · ${apiSettings.model}` : 'AI: Mode Simulasi'}
              </span>
              <button
                type="button"
                className="st-reset-btn"
                title="Bersihkan percakapan uji"
                onClick={() => setChats((prev) => ({ ...prev, [draft.key]: [] }))}
              >
                ↺
              </button>
            </div>
          </div>

          <div className="st-chat-feed">
            {draft.salamPembuka && (
              <div className="st-msg st-msg-bot">
                <div className="st-msg-bubble">{draft.salamPembuka}</div>
              </div>
            )}

            {currentMessages.map((m) => (
              <div key={m.id} className={`st-msg ${m.role === 'user' ? 'st-msg-user' : 'st-msg-bot'}`}>
                {m.usedFiles && m.usedFiles.length > 0 && (
                  <div className="st-tool-trace">
                    ▶ membaca pengetahuan · {m.usedFiles.join(', ')}
                  </div>
                )}
                <div className="st-msg-bubble" style={{ whiteSpace: 'pre-wrap' }}>
                  {m.text}
                </div>
              </div>
            ))}

            {chatBusy && (
              <div className="st-msg st-msg-bot">
                <div className="st-tool-trace">▶ {draft.nama} sedang memproses respons…</div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {quickQuestions.length > 0 && (
            <div className="st-quick-pills">
              {quickQuestions.slice(0, 4).map((q, idx) => (
                <button key={idx} type="button" className="st-pill" onClick={() => void sendTestMessage(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}

          <form
            className="st-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void sendTestMessage();
            }}
          >
            <input
              type="text"
              className="st-chat-input"
              placeholder={`Tulis pesan uji ke ${draft.nama}... (Enter kirim)`}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" className="st-send-btn" disabled={chatBusy || !chatInput.trim()}>
              Kirim
            </button>
          </form>
        </section>
      </div>

      {/* Bottom Studio Status Bar */}
      <footer className="st-statusbar">
        <div>
          <span style={{ color: liveAi ? '#10b981' : '#f59e0b' }}>●</span>{' '}
          {liveAi ? `${apiSettings.provider} (${apiSettings.model})` : 'Mode Simulasi (isi API Key untuk AI penuh)'}
          {'  ·  '}
          {knowledgeList.length} file pengetahuan
          {'  ·  '}
          {currentMessages.filter((m) => m.role === 'user').length} pesan uji
          {'  ·  '}
          tersimpan {savedTime}
        </div>
        <button
          type="button"
          className="st-link-reset"
          onClick={onResetAgents}
        >
          reset daftar agen bawaan
        </button>
      </footer>
    </div>
  );
};
