import React from 'react';
import type { Agen, Laporan } from '../config';

interface MissionBoardViewProps {
  agents: Agen[];
  laporan: Record<string, Laporan>;
  onGoToOffice: () => void;
}

export const MissionBoardView: React.FC<MissionBoardViewProps> = ({
  agents,
  laporan,
  onGoToOffice,
}) => {
  // Extract all metrics
  const allMetrics = agents.flatMap((a) => {
    const list = laporan[a.key]?.angka ?? [];
    return list.map((m) => ({
      ...m,
      agentName: a.nama,
      agentColor: a.warna,
    }));
  });

  // Extract all missions / waiting items
  const allMissions = agents.flatMap((a) => {
    const list = laporan[a.key]?.menunggu ?? [];
    return list.map((item) => ({
      text: item,
      agentName: a.nama,
      agentColor: a.warna,
      agentTask: a.tugas,
    }));
  });

  return (
    <div className="dash-content">
      <div className="dash-header-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1>Mission Board Kantor</h1>
            <p>Papan utama koordinasi kerja seluruh agen AI (terpasang di dinding tengah kantor 3D).</p>
          </div>
          <button type="button" className="dash-btn dash-btn-outline" onClick={onGoToOffice}>
            Lihat di Kantor 3D ➔
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <h2 style={{ fontSize: '1.15rem', fontWeight: 600, margin: '0 0 14px' }}>Capaian Angka Hari Ini</h2>
      <div className="dash-stats-grid">
        {allMetrics.length > 0 ? (
          allMetrics.map((m, i) => (
            <div key={i} className="dash-stat-card">
              <div
                className="dash-stat-icon"
                style={{
                  background: `${m.agentColor}20`,
                  color: m.agentColor,
                  fontWeight: 700,
                  fontSize: '1.1rem',
                }}
              >
                📊
              </div>
              <div>
                <div className="dash-stat-val" style={{ color: m.agentColor }}>
                  {m.nilai}
                </div>
                <div className="dash-stat-label">
                  {m.label} · <span style={{ opacity: 0.8 }}>{m.agentName}</span>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="dash-stat-card" style={{ gridColumn: '1 / -1', color: '#94a3b8' }}>
            Belum ada metrik angka hari ini.
          </div>
        )}
      </div>

      {/* Mission Items */}
      <div className="dash-card">
        <div className="dash-card-header">
          <h2 className="dash-card-title">
            <span>📌</span> Misi & Catatan Tertempel di Papan
          </h2>
          <span style={{ fontSize: '0.8125rem', color: '#94a3b8' }}>
            {allMissions.length} kartu aktif di papan
          </span>
        </div>

        {allMissions.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {allMissions.map((item, idx) => (
              <div
                key={idx}
                style={{
                  background: idx % 2 === 0 ? '#fef3c7' : '#cffafe',
                  color: '#1b1330',
                  padding: '16px',
                  borderRadius: 12,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  transform: `rotate(${idx % 2 === 0 ? '-1deg' : '1deg'})`,
                  transition: 'transform 0.15s ease',
                  borderTop: `4px solid ${item.agentColor}`,
                }}
              >
                <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                  AGEN: {item.agentName.toUpperCase()}
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.9375rem', lineHeight: 1.4 }}>
                  {item.text}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 10 }}>
                  Peran: {item.agentTask}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '30px 20px', color: '#94a3b8' }}>
            Papan misi sedang bersih dan kosong.
          </div>
        )}
      </div>
    </div>
  );
};
