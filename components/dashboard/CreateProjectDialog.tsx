"use client";

import { useEffect, useRef, useState } from "react";
import { useDashboard } from "./DashboardContext";
import type { ProjectEnvironment } from "./types";

export function CreateProjectDialog() {
  const { createDialogOpen, closeCreateDialog, createProject } = useDashboard();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState("");
  const [env, setEnv] = useState<ProjectEnvironment>("Production");
  const [branch, setBranch] = useState("main");
  const [error, setError] = useState("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (createDialogOpen) {
      if (!dlg.open) {
        dlg.showModal();
      }
      requestAnimationFrame(() => nameInputRef.current?.focus());
    } else if (dlg.open) {
      dlg.close();
    }
  }, [createDialogOpen]);

  const handleClose = () => {
    setError("");
    closeCreateDialog();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    if (!cleanName) {
      setError("Enter a project name to continue.");
      return;
    }
    createProject({
      name: cleanName,
      env,
      branch: branch.trim() || "main",
    });
    setName("");
    setEnv("Production");
    setBranch("main");
    setError("");
    closeCreateDialog();
  };

  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const r = dlg.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    ) {
      closeCreateDialog();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="glass-dialog"
      id="create-dialog"
      aria-labelledby="create-dialog-title"
      onClose={handleClose}
      onClick={handleDialogClick}
    >
      <div className="dialog-head">
        <div>
          <h2 id="create-dialog-title" className="panel-title">
            Create new project
          </h2>
          <p className="panel-caption">
            Deploy a new repository into your Nova workspace
          </p>
        </div>
        <button
          type="button"
          className="btn btn-glass btn-icon"
          aria-label="Close dialog"
          onClick={handleClose}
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

      <form
        id="create-project-form"
        className="dialog-body"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="field">
          <label htmlFor="new-name">Project name</label>
          <input
            ref={nameInputRef}
            id="new-name"
            name="name"
            type="text"
            className="text-input"
            placeholder="e.g. nova-billing-api"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="new-env">Target environment</label>
          <select
            id="new-env"
            name="env"
            className="select-input"
            value={env}
            onChange={(e) => setEnv(e.target.value as ProjectEnvironment)}
          >
            <option value="Production">Production</option>
            <option value="Preview">Preview</option>
            <option value="Staging">Staging</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="new-branch">Git branch</label>
          <input
            id="new-branch"
            name="branch"
            type="text"
            className="text-input"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            required
          />
        </div>
        <p
          id="create-error"
          style={{
            fontSize: "0.82rem",
            color: "var(--status-fail-ink)",
            minHeight: "1.1rem",
          }}
          role="alert"
        >
          {error}
        </p>
        <div
          style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}
        >
          <button
            type="button"
            className="btn btn-glass"
            onClick={handleClose}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Deploy project
          </button>
        </div>
      </form>
    </dialog>
  );
}
