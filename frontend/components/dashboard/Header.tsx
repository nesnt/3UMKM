"use client";

import { usePathname } from "next/navigation";
import { useDashboard } from "./DashboardContext";
import { getSectionByPathname } from "./data";

export function Header() {
  const pathname = usePathname();
  const {
    sidebarOpen,
    sidebarCollapsed,
    toggleSidebar,
    toggleSidebarCollapsed,
    openCmdDialog,
    triggerRefresh,
  } = useDashboard();

  const section = getSectionByPathname(pathname);

  const handleToggleNav = () => {
    if (window.innerWidth <= 960) {
      toggleSidebar();
    } else {
      toggleSidebarCollapsed();
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="sidebar-toggle-btn"
          id="mobile-menu-btn"
          aria-label="Toggle navigation"
          aria-expanded={sidebarOpen || !sidebarCollapsed}
          aria-controls="sidebar"
          title={sidebarCollapsed ? "Buka sidebar" : "Tutup sidebar"}
          onClick={handleToggleNav}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="2.5"
              y="3.5"
              width="15"
              height="13"
              rx="2.2"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M7.5 3.5V16.5"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
        </button>
        <div className="page-heading-group">
          <h1 className="page-title" id="view-title">
            {section.title}
          </h1>
          <p className="page-subtitle" id="view-subtitle">
            {section.subtitle}
          </p>
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="cmd-trigger"
          id="open-cmd-btn"
          aria-label="Buka menu perintah"
          onClick={openCmdDialog}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="9"
              cy="9"
              r="5.5"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path
              d="M13.5 13.5L17 17"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="cmd-label">Cari menu atau perintah…</span>
          <span className="kbd">Ctrl K</span>
        </button>

        <button
          type="button"
          className="btn btn-glass btn-icon"
          id="refresh-btn"
          aria-label="Muat ulang data dashboard"
          title="Segarkan data (R)"
          onClick={triggerRefresh}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M16 10A6 6 0 1 1 14.2 5.7M16 3.5V6.5H13"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}
