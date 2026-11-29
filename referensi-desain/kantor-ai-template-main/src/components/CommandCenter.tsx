import React, { useState } from 'react';
import { hasLiveApi } from '../ai';
import type { AgentProfile, ApiSettings, MissionRun } from '../types/dashboard';

interface CommandCenterProps {
  leader: AgentProfile;
  staffCount: number;
  apiSettings: ApiSettings;
  missions: MissionRun[];
  activeMissionId: string | null;
  isRunning: boolean;
  onSelectMission: (id: string) => void;
  onSubmitCommand: (perintah: string) => void;
  onClearHistory: () => void;
  onGoToOffice: () => void;
  onGoToApi: () => void;
}

export const CommandCenter: React.FC<CommandCenterProps> = ({
  leader,
  staffCount,
  apiSettings,
  missions,
  activeMissionId,
  isRunning,
  onSelectMission,
  onSubmitCommand,
  onClearHistory,
  onGoToOffice,
  onGoToApi,
}) => {
  const [input, setInput] = useState('');
  const [copied, setCopied] = useState(false);

  const selected = missions.find((m) => m.id === activeMissionId) ?? missions[0] ?? null;
  const liveAi = hasLiveApi(apiSettings);
  const suggestions = (leader.contohPertanyaan ?? []).filter((q) => q.trim());

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isRunning) return;
    onSubmitCommand(input.trim());
    setInput('');
  };

  return (
    <div className="dash-content cmd-page">
      <div className="cmd-header">
        <div>
          <h1>
            <span>{leader.ikon ?? '👔'}</span> Ruang Komando · {leader.nama}
          </h1>
          <p>
            Cukup ketik satu perintah untuk <b>{leader.nama}</b>. Ia akan memilih staf dari {staffCount} agen di kantor, membagi tugasnya, lalu menyerahkan satu laporan rangkuman untuk Anda.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="st-btn st-btn-ghost" onClick={onGoToApi}>
            <span style={{ color: liveAi ? '#10b981' : '#f59e0b' }}>●</span>{' '}
            {liveAi ? `${apiSettings.provider.toUpperCase()} Aktif` : 'Mode Simulasi · Pasang API Key'}
          </button>
          <button type="button" className="st-btn st-btn-save" onClick={onGoToOffice}>
            🏢 Tonton di Kantor 3D
          </button>
        </div>
      </div>

      {/* Command Input Box */}
      <form className="cmd-composer" onSubmit={handleSend}>
        <div className="cmd-composer-row">
          <textarea
            className="st-textarea cmd-textarea"
            rows={2}
            placeholder="Tulis perintah ke Pemimpin... (misal: Rekap kondisi penjualan & kas hari ini, lalu siapkan konsep promo besok)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (input.trim() && !isRunning) {
                  onSubmitCommand(input.trim());
                  setInput('');
                }
              }
            }}
          />
          <button type="submit" className="cmd-submit-btn" disabled={isRunning || !input.trim()}>
            {isRunning ? 'Memproses…' : 'Kirim Perintah'}
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="st-quick-pills" style={{ padding: '10px 0 0', borderTop: 0 }}>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                className="st-pill"
                disabled={isRunning}
                onClick={() => onSubmitCommand(s)}
              >
                ⚡ {s}
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Mission Workspace */}
      {missions.length === 0 ? (
        <div className="cmd-empty">
          <div style={{ fontSize: '2.2rem', marginBottom: 8 }}>{leader.ikon ?? '👔'}</div>
          <h2>Belum ada misi yang dijalankan</h2>
          <p>
            Ketik instruksi di atas atau klik salah satu contoh perintah cepat untuk melihat bagaimana <b>{leader.nama}</b> membagi pekerjaan ke agen-agen di kantor.
          </p>
        </div>
      ) : (
        <div className="cmd-grid">
          {/* History List */}
          <aside className="cmd-history" aria-label="Riwayat perintah">
            <div className="cmd-history-head">
              <strong>Riwayat Misi ({missions.length})</strong>
              {missions.length > 0 && !isRunning && (
                <button type="button" className="st-link-reset" onClick={onClearHistory}>
                  bersihkan
                </button>
              )}
            </div>
            <div className="cmd-history-list">
              {missions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`cmd-hist-item ${selected?.id === m.id ? 'active' : ''}`}
                  onClick={() => onSelectMission(m.id)}
                >
                  <div className="cmd-hist-top">
                    <span className={`cmd-status-dot ${m.status}`} />
                    <small>{m.waktu}</small>
                    <small style={{ marginLeft: 'auto', opacity: 0.7 }}>
                      {m.delegasi.length} agen
                    </small>
                  </div>
                  <div className="cmd-hist-title">{m.perintah}</div>
                </button>
              ))}
            </div>
          </aside>

          {/* Selected Mission Breakdown */}
          {selected && (
            <section className="cmd-detail" aria-label="Detail pengerjaan misi">
              <div className="cmd-card">
                <div className="cmd-step-head">
                  <span className="cmd-step-num">1</span>
                  <div>
                    <h3>Instruksi Bos & Pembagian Tugas Pemimpin</h3>
                    <small>
                      Dikirim pukul {selected.waktu} · {selected.mode === 'ai' ? 'AI Langsung' : 'Simulasi Cerdas'}
                    </small>
                  </div>
                  <span className={`cmd-status-badge ${selected.status}`}>
                    {selected.status === 'menganalisis'
                      ? 'Menganalisis tim…'
                      : selected.status === 'mendelegasikan'
                        ? 'Staf sedang bekerja…'
                        : selected.status === 'merangkum'
                          ? 'Pemimpin merangkum…'
                          : selected.status === 'selesai'
                            ? '✓ Selesai'
                            : '⚠ Gagal'}
                  </span>
                </div>

                <blockquote className="cmd-boss-quote">"{selected.perintah}"</blockquote>

                {selected.rencanaPemimpin && (
                  <p className="cmd-leader-plan">
                    <b>{leader.ikon ?? '👔'} Rencana {leader.nama}:</b> {selected.rencanaPemimpin}
                  </p>
                )}

                {selected.error && <p className="cmd-error">⚠ Terjadi kendala: {selected.error}</p>}
              </div>

              {/* Step 2: Delegated Staff Cards */}
              {selected.delegasi.length > 0 && (
                <div className="cmd-card">
                  <div className="cmd-step-head">
                    <span className="cmd-step-num">2</span>
                    <div>
                      <h3>Eksekusi Staf Terpilih ({selected.delegasi.length} Agen)</h3>
                      <small>Agen di bawah ini otomatis duduk mengetik di mejanya di Kantor 3D</small>
                    </div>
                  </div>

                  <div className="cmd-delegation-list">
                    {selected.delegasi.map((d) => (
                      <div key={d.agentKey} className="cmd-del-item">
                        <div className="cmd-del-top">
                          <span className="cmd-del-avatar" style={{ background: d.agentColor }}>
                            {d.agentIcon}
                          </span>
                          <div style={{ flex: 1 }}>
                            <strong>{d.agentName}</strong>
                            <p className="cmd-del-inst">{d.instruksi}</p>
                          </div>
                          <span className={`cmd-del-state ${d.status}`}>
                            {d.status === 'kerja' ? '⌨ Sedang mengetik…' : '✓ Selesai setor'}
                          </span>
                        </div>

                        {d.usedFiles && d.usedFiles.length > 0 && (
                          <div className="st-tool-trace" style={{ marginTop: 8 }}>
                            ▶ membaca pengetahuan · {d.usedFiles.join(', ')}
                          </div>
                        )}

                        {d.hasil && (
                          <details className="cmd-del-details">
                            <summary>Lihat hasil kerja {d.agentName}</summary>
                            <div className="cmd-del-output">{d.hasil}</div>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3: Final Consolidated Report from Leader */}
              <div className="cmd-card cmd-final-card">
                <div className="cmd-step-head">
                  <span className="cmd-step-num">3</span>
                  <div>
                    <h3>Laporan Akhir dari {leader.nama}</h3>
                    <small>Rangkuman gabungan siap pakai untuk Anda</small>
                  </div>
                  {selected.laporanAkhir && (
                    <button
                      type="button"
                      className="st-btn st-btn-ghost"
                      onClick={() => {
                        void navigator.clipboard?.writeText(selected.laporanAkhir ?? '');
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                    >
                      {copied ? '✓ Tersalin' : 'Salin Laporan'}
                    </button>
                  )}
                </div>

                {selected.laporanAkhir ? (
                  <div className="cmd-final-body">{selected.laporanAkhir}</div>
                ) : (
                  <div className="cmd-waiting-box">
                    {selected.status === 'gagal'
                      ? 'Laporan akhir tidak tersedia karena eksekusi terhenti.'
                      : `⏳ Menunggu seluruh staf selesai menyetor hasil ke ${leader.nama}…`}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
