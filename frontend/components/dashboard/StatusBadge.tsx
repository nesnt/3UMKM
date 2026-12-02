import type { ProjectStatus } from "./types";

const STATUS_CONFIG: Record<
  ProjectStatus,
  { cls: string; label: string; icon: React.ReactNode }
> = {
  live: {
    cls: "status-live",
    label: "Live",
    icon: (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M2.5 6.3L4.9 8.6L9.5 3.6"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  building: {
    cls: "status-building",
    label: "Building",
    icon: (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M6 2A4 4 0 1 1 2.4 7.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  paused: {
    cls: "status-paused",
    label: "Paused",
    icon: (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M4.2 3V9M7.8 3V9"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  failed: {
    cls: "status-failed",
    label: "Failed",
    icon: (
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M3.2 3.2L8.8 8.8M8.8 3.2L3.2 8.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.live;
  return (
    <span className={`status-badge ${cfg.cls}`}>
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}
