"use client";

import { useEffect, useRef } from "react";

interface SignOutConfirmDialogProps {
  open: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SignOutConfirmDialog({
  open,
  isLoading = false,
  onConfirm,
  onCancel,
}: SignOutConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (isLoading) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) onCancel();
  };

  return (
    <dialog
      ref={dialogRef}
      className="nova-signout-dialog"
      aria-labelledby="signout-dialog-title"
      aria-describedby="signout-dialog-desc"
      onClose={onCancel}
      onClick={handleBackdropClick}
    >
      <div className="nova-signout-card">
        <div className="nova-signout-head">
          <div className="nova-signout-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <button
            type="button"
            className="nova-signout-close"
            aria-label="Tutup dialog"
            onClick={onCancel}
            disabled={isLoading}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path
                d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <h2 id="signout-dialog-title" className="nova-signout-title">
          Keluar dari akun Nova?
        </h2>
        <p id="signout-dialog-desc" className="nova-signout-desc">
          Sesi akunmu akan diakhiri dan kamu perlu masuk kembali untuk mengakses
          ruang kerja usahamu.
        </p>

        <div className="nova-signout-actions">
          <button
            type="button"
            className="nova-signout-btn is-cancel"
            onClick={onCancel}
            disabled={isLoading}
          >
            Batal
          </button>
          <button
            type="button"
            className="nova-signout-btn is-confirm"
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? "Keluar..." : "Ya, Keluar"}
          </button>
        </div>
      </div>

      <style jsx>{`
        dialog.nova-signout-dialog {
          margin: auto;
          padding: 0;
          width: min(92vw, 410px);
          border: none;
          border-radius: 20px;
          background: transparent;
          color: #f7f8fc;
          overflow: visible;
        }
        dialog.nova-signout-dialog::backdrop {
          background: rgba(7, 8, 12, 0.72);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
        }
        .nova-signout-card {
          padding: 24px;
          border-radius: 20px;
          border: 1px solid rgba(255, 255, 255, 0.14);
          background: rgba(20, 22, 30, 0.96);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.14),
            0 28px 72px rgba(0, 0, 0, 0.65);
          font-family: inherit;
        }
        .nova-signout-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
        }
        .nova-signout-icon {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          display: grid;
          place-items: center;
          background: rgba(253, 164, 175, 0.12);
          border: 1px solid rgba(253, 164, 175, 0.28);
          color: #fda4af;
        }
        .nova-signout-close {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.04);
          color: #b4b8c5;
          display: grid;
          place-items: center;
          cursor: pointer;
          transition: background-color 0.16s, color 0.16s;
        }
        .nova-signout-close:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
          color: #ffffff;
        }
        .nova-signout-title {
          font-size: 1.18rem;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #f7f8fc;
          margin: 0 0 6px;
        }
        .nova-signout-desc {
          font-size: 0.88rem;
          line-height: 1.55;
          color: #b4b8c5;
          margin: 0 0 22px;
        }
        .nova-signout-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
        }
        .nova-signout-btn {
          border-radius: 9999px;
          font-size: 0.88rem;
          font-weight: 600;
          padding: 10px 20px;
          cursor: pointer;
          border: 1px solid transparent;
          transition:
            transform 0.15s,
            background-color 0.15s,
            border-color 0.15s;
        }
        .nova-signout-btn:active:not(:disabled) {
          transform: scale(0.98);
        }
        .nova-signout-btn:disabled {
          opacity: 0.6;
          cursor: wait;
        }
        .nova-signout-btn.is-cancel {
          background: rgba(255, 255, 255, 0.05);
          border-color: rgba(255, 255, 255, 0.18);
          color: #e4e6ef;
        }
        .nova-signout-btn.is-cancel:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(255, 255, 255, 0.34);
        }
        .nova-signout-btn.is-confirm {
          background: #fda4af;
          color: #16090c;
        }
        .nova-signout-btn.is-confirm:hover:not(:disabled) {
          background: #fecdd3;
        }
      `}</style>
    </dialog>
  );
}
