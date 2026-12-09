"use client";

import { useCallback, useEffect, useRef } from "react";
import { AgentAvatar } from "./AgentAvatar";
import type { ResolvedCatalogAgent } from "./types";

interface AgentDetailDialogProps {
  agent: ResolvedCatalogAgent | null;
  busy: boolean;
  onClose: () => void;
  onToggleActive: (agent: ResolvedCatalogAgent, nextActive: boolean) => void;
}

const WORK_LABEL: Record<ResolvedCatalogAgent["kerja"], string> = {
  bekerja: "Sedang bekerja",
  standby: "Standby",
  menunggu: "Menunggu persetujuan",
};

export function AgentDetailDialog({
  agent,
  busy,
  onClose,
  onToggleActive,
}: AgentDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flashScrollbar = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    body.classList.add("is-scrolling");
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      body.classList.remove("is-scrolling");
    }, 950);
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (!agent) {
      if (dlg.open) dlg.close();
      return;
    }

    if (!dlg.open) dlg.showModal();
    flashScrollbar();

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const scrollContainers = Array.from(
      document.querySelectorAll<HTMLElement>(".dashboard-main, .app-main")
    );
    const prevContainerOverflows = scrollContainers.map(
      (el) => el.style.overflow
    );

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    for (const el of scrollContainers) {
      el.style.overflow = "hidden";
    }

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      scrollContainers.forEach((el, idx) => {
        el.style.overflow = prevContainerOverflows[idx] ?? "";
      });
    };
  }, [agent, flashScrollbar]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const statusClass = agent
    ? agent.aktif
      ? `ka-status-badge st-${agent.kerja}`
      : "ka-status-badge ka-status-nonaktif"
    : "";
  const statusText = agent
    ? agent.aktif
      ? WORK_LABEL[agent.kerja]
      : "Tidak Aktif"
    : "";

  return (
    <dialog
      ref={dialogRef}
      className="ka-dialog"
      aria-labelledby="ka-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {agent && (
        <div
          ref={bodyRef}
          className="ka-dialog-body"
          onScroll={flashScrollbar}
        >
          <div
            className="ka-dialog-head"
            style={
              {
                "--c1": agent.warna[0],
                "--c2": agent.warna[1],
              } as React.CSSProperties
            }
          >
            <div className="ka-dialog-avatar">
              <AgentAvatar
                spec={agent.avatar}
                agentId={agent.id}
                inactive={!agent.aktif}
              />
            </div>
            <div className="ka-card-title-group">
              <h2 className="ka-agent-name" id="ka-dialog-title">
                {agent.nama}
              </h2>
              <p className="ka-agent-category">Agen {agent.kategori}</p>
              <p style={{ marginTop: "0.45rem" }}>
                <span className={statusClass}>{statusText}</span>
              </p>
            </div>
            <button
              type="button"
              className="ka-dialog-close"
              aria-label="Tutup detail"
              onClick={onClose}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <p className="ka-agent-desc">{agent.ringkas}</p>

          {agent.aktif && (
            <div className="ka-dialog-section">
              <h3>Saat ini</h3>
              <p className="ka-agent-desc">{agent.aktivitasText}</p>
            </div>
          )}

          {agent.rekomendasiLabel && (
            <div className="ka-dialog-section">
              <h3>Disarankan untuk usahamu</h3>
              <p className="ka-agent-desc">
                Cocok untuk masalah: {agent.rekomendasiLabel}
              </p>
            </div>
          )}

          <div className="ka-dialog-section">
            <h3>Tugas</h3>
            <ul className="ka-task-list">
              {agent.tugas.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="ka-dialog-section">
            <h3>Keahlian</h3>
            <ul className="ka-skill-tags">
              {agent.keahlian.map((k) => (
                <li key={k} className="ka-skill-tag">
                  {k}
                </li>
              ))}
            </ul>
          </div>

          <div className="ka-dialog-actions">
            {agent.lockedActive ? (
              <button type="button" className="btn btn-glass" disabled>
                Manager Utama (Selalu Aktif)
              </button>
            ) : agent.aktif ? (
              <button
                type="button"
                className="btn btn-glass"
                disabled={busy}
                onClick={() => onToggleActive(agent, false)}
              >
                {busy ? "Menyimpan..." : "Nonaktifkan"}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => onToggleActive(agent, true)}
              >
                {busy ? "Menyimpan..." : "Aktifkan"}
              </button>
            )}
            <button type="button" className="btn btn-glass" onClick={onClose}>
              Tutup
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
