"use client";

import { usePathname } from "next/navigation";
import { useDashboard } from "./DashboardContext";
import { getSectionByPathname } from "./data";

export function Header() {
  const pathname = usePathname();
  const {
    sidebarOpen,
    toggleSidebar,
    openCmdDialog,
    triggerRefresh,
    openCreateDialog,
  } = useDashboard();

  const section = getSectionByPathname(pathname);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          id="mobile-menu-btn"
          aria-label="Open navigation"
          aria-expanded={sidebarOpen}
          aria-controls="sidebar"
          onClick={toggleSidebar}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3 6H17M3 10H17M3 14H17"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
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
          aria-label="Open command menu"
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
          <span className="cmd-label">Search commands…</span>
          <span className="kbd">Ctrl K</span>
        </button>

        <button
          type="button"
          className="btn btn-glass btn-icon"
          id="refresh-btn"
          aria-label="Reload dashboard data"
          title="Refresh data (R)"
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

        <button
          type="button"
          className="btn btn-primary"
          id="open-create-btn"
          onClick={openCreateDialog}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 3.2V12.8M3.2 8H12.8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span>New Project</span>
        </button>
      </div>
    </header>
  );
}
