import React, { useState } from 'react';
import type { Agen, Laporan } from '../config';

interface ReportsViewProps {
  agents: Agen[];
  laporan: Record<string, Laporan>;
  onApproveWaiting: (agentKey: string, index: number) => void;
  onRejectWaiting: (agentKey: string, index: number) => void;
  onResolveUrgent: (agentKey: string, index: number) => void;
  onUpdateRingkasan: (agentKey: string, text: string) => void;
  onGoToOffice: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  agents,
  laporan,
  onApproveWaiting,
  onRejectWaiting,
  onResolveUrgent,
  onUpdateRingkasan,
  onGoToOffice,
}) => {
  const [activeTab, setActiveTab] = useState<'waiting' | 'urgent' | 'summary'>('waiting');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  // Collect all waiting items
  const allWaiting = agents.flatMap((a) => {
    const list = laporan[a.key]?.menunggu ?? [];
    return list.map((item, idx) => ({
      agentKey: a.key,
      agentName: a.nama,
      agentColor: a.warna,
      agentTask: a.tugas,
      index: idx,
      text: item,
    }));
  });

  // Collect all urgent items
  const allUrgent = agents.flatMap((a) => {
    const list = laporan[a.key]?.mendesak ?? [];
    return list.map((item, idx) => ({
      agentKey: a.key,
      agentName: a.nama,
      agentColor: a.warna,
      agentTask: a.tugas,
      index: idx,
      text: item,
    }));
  });

  return (
    <div className="dash-content">
      <div className="dash-header-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>Hasil Kerja & Laporan Agen</h1>
            <p>Pusat persetujuan (approval), penyelesaian tugas mendesak, dan rekap kerja harian seluruh agen AI.</p>
          </div>
          <button type="button" className="dash-btn dash-btn-outline" onClick={onGoToOffice}>
            Lihat di Kantor 3D ➔
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button
          type="button"
          className={`dash-btn ${activeTab === 'waiting' ? 'dash-btn-primary' : 'dash-btn-outline'}`}
          onClick={() => setActiveTab('waiting')}
        >
          ⏳ Menunggu Persetujuan ({allWaiting.length})
        </button>
        <button
          type="button"
          className={`dash-btn ${activeTab === 'urgent' ? 'dash-btn-primary' : 'dash-btn-outline'}`}
          onClick={() => setActiveTab('urgent')}
        >
          ⚠ Tugas Mendesak ({allUrgent.length})
        </button>
        <button
          type="button"
          className={`dash-btn ${activeTab === 'summary' ? 'dash-btn-primary' : 'dash-btn-outline'}`}
          onClick={() => setActiveTab('summary')}
        >
          📄 Ringkasan Agen ({agents.length})
        </button>
      </div>

      {/* Content based on tab */}
      {activeTab === 'waiting' && (
        <div className="dash-card">
          <div className="dash-card-header">
            <h2 className="dash-card-title">
              <span>⏳</span> Butir Menunggu Keputusan Anda
            </h2>
            <span style={{ fontSize: '0.8125rem', color: '#94a3b8' }}>
              Item ini memunculkan tanda seru (!) merah di atas kepala agen di kantor 3D.
            </span>
          </div>

          {allWaiting.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🎉</div>
              <p>Tidak ada butir yang menunggu persetujuan. Semua agen bekerja lancar!</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {allWaiting.map((item, i) => (
                <div
                  key={`${item.agentKey}-${item.index}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px',
                    borderRadius: 12,
                    background: '#151928',
                    border: '1px solid var(--dash-border)',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: item.agentColor,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        color: '#fff',
                        flexShrink: 0,
                      }}
                    >
                      {item.agentName[0]}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                        {item.text}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                        Diajukan oleh: <b style={{ color: item.agentColor }}>{item.agentName}</b> ({item.agentTask})
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="dash-btn dash-btn-success dash-btn-sm"
                      onClick={() => onApproveWaiting(item.agentKey, item.index)}
                    >
                      ✓ Setujui (Approve)
                    </button>
                    <button
                      type="button"
                      className="dash-btn dash-btn-danger dash-btn-sm"
                      onClick={() => onRejectWaiting(item.agentKey, item.index)}
                    >
                      ✕ Tolak
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'urgent' && (
        <div className="dash-card">
          <div className="dash-card-header">
            <h2 className="dash-card-title">
              <span>⚠</span> Butir Tugas Mendesak (Urgent)
            </h2>
            <span style={{ fontSize: '0.8125rem', color: '#94a3b8' }}>
              Item ini menyebabkan meja agen berkedip di kantor 3D.
            </span>
          </div>

          {allUrgent.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>✨</div>
              <p>Tidak ada tugas mendesak saat ini. Suasana kantor tenang.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {allUrgent.map((item, i) => (
                <div
                  key={`${item.agentKey}-${item.index}-${i}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px',
                    borderRadius: 12,
                    background: '#1f1522',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: '#ef4444',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        color: '#fff',
                        flexShrink: 0,
                      }}
                    >
                      ⚠
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem', color: '#fca5a5' }}>
                        {item.text}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2 }}>
                        Agen Penanggung Jawab: <b style={{ color: item.agentColor }}>{item.agentName}</b>
                      </div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="dash-btn dash-btn-success dash-btn-sm"
                      onClick={() => onResolveUrgent(item.agentKey, item.index)}
                    >
                      ✓ Tandai Selesai
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="dash-card">
          <div className="dash-card-header">
            <h2 className="dash-card-title">
              <span>📄</span> Gelembung Status & Ringkasan Harian
            </h2>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            {agents.map((ag) => {
              const ringkasan = laporan[ag.key]?.ringkasan || 'Belum ada ringkasan hari ini.';
              const isEditing = editingKey === ag.key;

              return (
                <div
                  key={ag.key}
                  style={{
                    padding: '16px',
                    borderRadius: 12,
                    background: '#151928',
                    border: '1px solid var(--dash-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          background: ag.warna,
                          display: 'inline-block',
                        }}
                      />
                      <b style={{ fontSize: '1rem' }}>{ag.nama}</b>
                      <span style={{ fontSize: '0.8125rem', color: '#94a3b8' }}>({ag.tugas})</span>
                    </div>

                    {!isEditing && (
                      <button
                        type="button"
                        className="dash-btn dash-btn-outline dash-btn-sm"
                        onClick={() => {
                          setEditingKey(ag.key);
                          setEditText(laporan[ag.key]?.ringkasan || '');
                        }}
                      >
                        Ubah Teks
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div>
                      <textarea
                        className="dash-form-textarea"
                        rows={3}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        placeholder="Tulis ringkasan aktivitas agen..."
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          className="dash-btn dash-btn-outline dash-btn-sm"
                          onClick={() => setEditingKey(null)}
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          className="dash-btn dash-btn-primary dash-btn-sm"
                          onClick={() => {
                            onUpdateRingkasan(ag.key, editText);
                            setEditingKey(null);
                          }}
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 8,
                        background: '#0f121d',
                        fontSize: '0.875rem',
                        color: '#cbd5e1',
                        borderLeft: `4px solid ${ag.warna}`,
                      }}
                    >
                      "{ringkasan}"
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
