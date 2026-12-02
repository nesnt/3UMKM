"use client";

import { useDashboard } from "./DashboardContext";

export function Toast() {
  const { toast, hideToast } = useDashboard();

  return (
    <div
      className={`toast${toast.visible ? " is-visible" : ""}`}
      id="toast"
      role="status"
      aria-live="polite"
    >
      <span id="toast-msg">{toast.message}</span>
      <button
        type="button"
        className="row-action-btn"
        id="toast-undo-btn"
        hidden={!toast.undoHandler}
        onClick={() => {
          toast.undoHandler?.();
          hideToast();
        }}
      >
        Undo
      </button>
    </div>
  );
}
