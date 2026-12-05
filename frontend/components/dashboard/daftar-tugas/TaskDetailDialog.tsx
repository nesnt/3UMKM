"use client";

import { useEffect, useRef } from "react";
import { AgentAvatar } from "../katalog-agent/AgentAvatar";
import type { CatalogAgentDefinition } from "../katalog-agent/types";
import {
  formatTaskDateTime,
  TASK_ACTION_LABELS,
  TASK_STATUS_LABELS,
  type AgentTaskItem,
} from "./types";

interface TaskDetailDialogProps {
  task: AgentTaskItem | null;
  agentDef: CatalogAgentDefinition | null;
  deciding: boolean;
  onClose: () => void;
  onDecide: (taskId: string, decision: "approve" | "reject") => void;
}

export function TaskDetailDialog({
  task,
  agentDef,
  deciding,
  onClose,
  onDecide,
}: TaskDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (!task) {
      if (dlg.open) dlg.close();
      return;
    }

    if (!dlg.open) dlg.showModal();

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
  }, [task]);

  const colors: [string, string] = agentDef?.warna ?? ["#3b82f6", "#1e3a8a"];

  return (
    <dialog
      ref={dialogRef}
      className="dt-dialog"
      aria-labelledby="dt-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {task && (
        <div className="dt-dialog-body">
          <div className="dt-dialog-head">
            <div className="dt-dialog-agent">
              <div
                className="dt-task-avatar"
                style={
                  {
                    "--c1": colors[0],
                    "--c2": colors[1],
                  } as React.CSSProperties
                }
              >
                {agentDef && (
                  <AgentAvatar spec={agentDef.avatar} agentId={agentDef.id} />
                )}
              </div>
              <div>
                <div className="dt-task-meta-row">
                  <span className="dt-agent-tag">{task.agentName}</span>
                  <span className={`dt-status-badge dt-status-${task.status}`}>
                    {TASK_STATUS_LABELS[task.status]}
                  </span>
                </div>
                <h2
                  id="dt-dialog-title"
                  style={{ fontSize: "1.05rem", marginTop: "0.25rem" }}
                >
                  {task.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              className="dt-dialog-close"
              aria-label="Tutup detail tugas"
              onClick={onClose}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>

          <div className="dt-dialog-kv">
            <div>
              <span>Jenis Aksi</span>
              <strong>{TASK_ACTION_LABELS[task.action]}</strong>
            </div>
            <div>
              <span>Mode Eksekusi</span>
              <strong>
                {task.requiresApproval ? "Perlu Persetujuan" : "Otomatis"}
              </strong>
            </div>
            <div>
              <span>Dibuat</span>
              <strong>{formatTaskDateTime(task.createdAt)}</strong>
            </div>
            <div>
              <span>Selesai / Diputuskan</span>
              <strong>
                {formatTaskDateTime(task.completedAt || task.decidedAt)}
              </strong>
            </div>
          </div>

          {task.resultSummary && (
            <div className="dt-dialog-section">
              <h3>Ringkasan Hasil</h3>
              <p style={{ fontSize: "0.86rem", lineHeight: 1.55 }}>
                {task.resultSummary}
              </p>
            </div>
          )}

          {task.errorMessage && (
            <div className="dt-dialog-section">
              <h3>Catatan Error</h3>
              <p className="dt-task-error">{task.errorMessage}</p>
            </div>
          )}

          {task.payload && Object.keys(task.payload).length > 0 && (
            <div className="dt-dialog-section">
              <h3>Detail Parameter Tugas</h3>
              <pre className="dt-dialog-pre">
                {JSON.stringify(task.payload, null, 2)}
              </pre>
            </div>
          )}

          <div className="dt-dialog-actions">
            {task.status === "awaiting_approval" && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={deciding}
                  onClick={() => onDecide(task.id, "approve")}
                >
                  {deciding ? "Memproses..." : "Setujui Tugas"}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={deciding}
                  onClick={() => onDecide(task.id, "reject")}
                >
                  Tolak
                </button>
              </>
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
