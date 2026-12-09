"use client";

import { useEffect, useRef } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busyLabel?: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Hapus",
  cancelLabel = "Batal",
  busyLabel = "Menghapus…",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="glass-dialog"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onCancel();
      }}
    >
      <div className="dialog-head">
        <div>
          <h2 id="confirm-dialog-title" className="panel-title">
            {title}
          </h2>
          <p
            id="confirm-dialog-desc"
            className="panel-caption"
            style={{ marginTop: "0.3rem" }}
          >
            {description}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-glass btn-icon"
          aria-label="Tutup konfirmasi"
          disabled={busy}
          onClick={onCancel}
        >
          ✕
        </button>
      </div>

      <div
        className="dialog-body"
        style={{
          flexDirection: "row",
          justifyContent: "flex-end",
          gap: "0.65rem",
          paddingTop: "1rem",
        }}
      >
        <button
          type="button"
          className="btn btn-glass"
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={tone === "primary" ? "btn btn-primary" : "btn btn-danger-ghost"}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
