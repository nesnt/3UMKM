"use client";

import { useEffect, useRef } from "react";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { formatNumber } from "./data";
import { StatusBadge } from "./StatusBadge";
import type { ProjectItem } from "./types";

interface InspectorDrawerProps {
  project: ProjectItem | null;
  open: boolean;
  onClose: () => void;
  onRedeploy: (id: string) => void;
  onTogglePause: (id: string) => void;
  onDelete: (id: string) => void;
}

export function InspectorDrawer({
  project,
  open,
  onClose,
  onRedeploy,
  onTogglePause,
  onDelete,
}: InspectorDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, open]);

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(onClose);

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      id="inspector-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      hidden={!project}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 id="drawer-title" className="panel-title">
              {project?.name ?? "Project details"}
            </h2>
            <p
              id="drawer-domain"
              className="project-domain"
              style={{ marginTop: "0.2rem" }}
            >
              {project ? `https://${project.domain}` : "nova.app"}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn btn-glass btn-icon"
            id="close-drawer-btn"
            aria-label="Close inspector"
            onClick={onClose}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="drawer-body">
          <div id="drawer-status-wrap">
            {project ? <StatusBadge status={project.status} /> : null}
          </div>

          <div className="detail-list">
            <div>
              <p className="detail-label">Environment</p>
              <p className="detail-val" id="drawer-env">
                {project?.env ?? "Production"}
              </p>
            </div>
            <div>
              <p className="detail-label">Region</p>
              <p className="detail-val" id="drawer-region">
                {project?.region ?? "sin-01"}
              </p>
            </div>
            <div>
              <p className="detail-label">Build duration</p>
              <p className="detail-val" id="drawer-duration">
                {project ? `${project.duration}s` : "0s"}
              </p>
            </div>
            <div>
              <p className="detail-label">24h Requests</p>
              <p className="detail-val" id="drawer-requests">
                {project ? formatNumber(project.requests) : "0"}
              </p>
            </div>
          </div>

          <div>
            <p className="detail-label" style={{ marginBottom: "0.45rem" }}>
              Latest build log
            </p>
            <pre className="log-box" id="drawer-logs">
              {project?.logs ?? ""}
            </pre>
          </div>
        </div>

        <div className="drawer-footer">
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              id="drawer-redeploy-btn"
              onClick={() => project && onRedeploy(project.id)}
            >
              Redeploy
            </button>
            <button
              type="button"
              className="btn btn-glass"
              id="drawer-toggle-pause-btn"
              onClick={() => project && onTogglePause(project.id)}
            >
              {project?.status === "paused" ? "Resume" : "Pause"}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-danger-ghost"
            id="drawer-delete-btn"
            onClick={() => {
              if (!project) return;
              onDelete(project.id);
              onClose();
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
