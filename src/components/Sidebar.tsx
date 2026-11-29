import React from 'react';
import type { DashboardTab } from '../types/dashboard';

interface SidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  agentCount: number;
  waitingCount: number;
  urgentCount: number;
  missionRunning: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  agentCount,
  waitingCount,
  urgentCount,
  missionRunning,
  collapsed,
  onToggleCollapse,
}) => {
  return (
    <aside className={`dash-sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="dash-sidebar-header">
        <div className="dash-brand">
          <div className="dash-brand-icon" title="Kantor AI">🏢</div>
          {!collapsed && (
            <div>
              <div className="dash-brand-title">Kantor AI</div>
              <div className="dash-brand-sub">Tim & Komando</div>
            </div>
          )}
        </div>
        <button
          type="button"
          className="dash-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
        >
          {collapsed ? '▶' : '◀'}
        </button>
      </div>

      <nav className="dash-nav" aria-label="Menu utama">
        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'kantor' ? 'active' : ''}`}
          onClick={() => onSelectTab('kantor')}
          title="Kantor Agent (3D)"
        >
          <span className="dash-nav-icon">🏢</span>
          {!collapsed && <span>Kantor Agent</span>}
        </button>

        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'komando' ? 'active' : ''}`}
          onClick={() => onSelectTab('komando')}
          title="Perintah ke Pemimpin"
        >
          <span className="dash-nav-icon">👔</span>
          {!collapsed && <span>Ruang Komando</span>}
          {!collapsed && missionRunning && (
            <span className="dash-badge warning">Aktif</span>
          )}
        </button>

        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'agents' ? 'active' : ''}`}
          onClick={() => onSelectTab('agents')}
          title="Studio Kelola Agent"
        >
          <span className="dash-nav-icon">🤖</span>
          {!collapsed && <span>Kelola Agent</span>}
          {!collapsed && <span className="dash-badge">{agentCount}</span>}
        </button>

        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'laporan' ? 'active' : ''}`}
          onClick={() => onSelectTab('laporan')}
          title="Hasil & Laporan"
        >
          <span className="dash-nav-icon">📋</span>
          {!collapsed && <span>Hasil & Laporan</span>}
          {!collapsed && waitingCount > 0 && (
            <span className="dash-badge warning" title={`${waitingCount} butir menunggu persetujuan`}>
              {waitingCount} !
            </span>
          )}
        </button>

        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'mission' ? 'active' : ''}`}
          onClick={() => onSelectTab('mission')}
          title="Mission Board"
        >
          <span className="dash-nav-icon">📊</span>
          {!collapsed && <span>Mission Board</span>}
          {!collapsed && urgentCount > 0 && (
            <span className="dash-badge" style={{ background: '#ef4444', color: '#fff' }} title={`${urgentCount} mendesak`}>
              {urgentCount} ⚠
            </span>
          )}
        </button>

        <button
          type="button"
          className={`dash-nav-btn ${activeTab === 'api' ? 'active' : ''}`}
          onClick={() => onSelectTab('api')}
          title="AI & API Key"
        >
          <span className="dash-nav-icon">🔑</span>
          {!collapsed && <span>AI & API Key</span>}
        </button>
      </nav>

      <div className="dash-sidebar-footer">
        {!collapsed ? (
          <div>
            <span style={{ color: '#10b981', marginRight: 6 }}>●</span>
            <span>Pemimpin Siaga</span>
          </div>
        ) : (
          <span style={{ color: '#10b981', margin: 'auto' }}>●</span>
        )}
      </div>
    </aside>
  );
};
