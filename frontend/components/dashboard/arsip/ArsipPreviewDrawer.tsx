"use client";

import { useState } from "react";
import { resolveOrchestratorAssetUrl } from "@/lib/orchestrator";
import type { Database } from "@/lib/supabase/database.types";

export type ArchiveContentType = Database["public"]["Enums"]["content_type"];

export interface ArchiveAgentMeta {
  id: number;
  code: string;
  name: string;
  character_color: string | null;
}

export interface ArchiveFileMeta {
  id: string;
  storage_path: string;
  mime_type: string | null;
  original_name: string | null;
  size_bytes: number | null;
}

export interface ArchiveItemRecord {
  id: string;
  business_id: string;
  agent_id: number | null;
  task_id: string | null;
  type: ArchiveContentType;
  title: string | null;
  body: string | null;
  file_id: string | null;
  created_at: string;
  agent: ArchiveAgentMeta | null;
  file: ArchiveFileMeta | null;
}

export const CONTENT_TYPE_META: Record<
  ArchiveContentType,
  { label: string; badgeClass: string }
> = {
  image: { label: "Gambar", badgeClass: "status-building" },
  caption: { label: "Caption", badgeClass: "status-live" },
  document: { label: "Dokumen", badgeClass: "status-paused" },
  report: { label: "Laporan", badgeClass: "status-live" },
};

export function resolveArchiveImageUrl(item: ArchiveItemRecord): string {
  const raw = item.body?.trim() || item.file?.storage_path?.trim() || "";
  if (!raw) return "";
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  return resolveOrchestratorAssetUrl(raw);
}

export function formatArchiveDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

interface ArsipPreviewDrawerProps {
  item: ArchiveItemRecord | null;
  busyDelete?: boolean;
  onClose: () => void;
  onCopy: (item: ArchiveItemRecord) => void;
  onDownload: (item: ArchiveItemRecord) => void;
  onDelete: (item: ArchiveItemRecord) => void;
}

function renderFormattedLines(text: string) {
  const lines = text.split(/\r?\n/);
  return lines.map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={index} style={{ height: "0.35rem" }} aria-hidden="true" />;
    }
    if (trimmed.startsWith("# ")) {
      return (
        <h4 key={index} className="arsip-prose-h1">
          {trimmed.slice(2)}
        </h4>
      );
    }
    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      return (
        <h5 key={index} className="arsip-prose-h2">
          {trimmed.replace(/^#{2,3}\s+/, "")}
        </h5>
      );
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      return (
        <p key={index} className="arsip-prose-bullet">
          {trimmed.slice(2)}
        </p>
      );
    }
    return <p key={index}>{line}</p>;
  });
}

export function ArsipPreviewDrawer({
  item,
  busyDelete = false,
  onClose,
  onCopy,
  onDownload,
  onDelete,
}: ArsipPreviewDrawerProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const open = Boolean(item);
  const typeMeta = item ? CONTENT_TYPE_META[item.type] : null;
  const imageUrl = item && item.type === "image" ? resolveArchiveImageUrl(item) : "";
  const hasImageFailed = item ? Boolean(failedImages[item.id]) : false;

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busyDelete) {
          onClose();
        }
      }}
    >
      <aside
        className="drawer-panel arsip-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="arsip-drawer-title"
      >
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <h2 id="arsip-drawer-title" className="panel-title">
              {item?.title?.trim() || "Pratinjau Arsip AI"}
            </h2>
            <p className="panel-caption" style={{ marginTop: "0.2rem" }}>
              {item ? formatArchiveDateTime(item.created_at) : ""}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-glass btn-icon"
            aria-label="Tutup pratinjau arsip"
            disabled={busyDelete}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {item ? (
            <>
              <div className="arsip-drawer-meta">
                <div className="arsip-drawer-meta-item">
                  <span className="arsip-drawer-meta-label">Tipe Konten</span>
                  <div>
                    <span className={`status-badge ${typeMeta?.badgeClass || "status-building"}`}>
                      {typeMeta?.label || item.type}
                    </span>
                  </div>
                </div>
                <div className="arsip-drawer-meta-item">
                  <span className="arsip-drawer-meta-label">Agen Pembuat</span>
                  <span className="arsip-drawer-meta-val">
                    {item.agent?.name || "Sistem AI Nova"}
                  </span>
                </div>
                {item.file?.original_name ? (
                  <div className="arsip-drawer-meta-item">
                    <span className="arsip-drawer-meta-label">Nama Berkas</span>
                    <span className="arsip-drawer-meta-val">
                      {item.file.original_name}
                    </span>
                  </div>
                ) : null}
                {item.task_id ? (
                  <div className="arsip-drawer-meta-item">
                    <span className="arsip-drawer-meta-label">ID Tugas Terkait</span>
                    <span
                      className="arsip-drawer-meta-val"
                      style={{ fontFamily: "var(--font-mono)", fontSize: "0.76rem" }}
                    >
                      {item.task_id}
                    </span>
                  </div>
                ) : null}
              </div>

              {item.type === "image" ? (
                <div className="arsip-preview-image-frame">
                  {imageUrl && !hasImageFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt={item.title || "Poster promosi AI"}
                      className="arsip-preview-img"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }))
                      }
                    />
                  ) : (
                    <div className="arsip-preview-fallback">
                      Pratinjau gambar tidak dapat dimuat saat ini. Pastikan layanan backend AI Orchestrator aktif untuk mengakses aset{" "}
                      <code style={{ fontFamily: "var(--font-mono)" }}>
                        {item.body || item.file?.storage_path || "-"}
                      </code>
                      .
                    </div>
                  )}
                </div>
              ) : (
                <div className="arsip-prose">
                  {item.body?.trim() ? (
                    renderFormattedLines(item.body)
                  ) : (
                    <p style={{ color: "var(--ink-muted)" }}>
                      Tidak ada isi teks pada item arsip ini.
                    </p>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        {item ? (
          <div className="arsip-drawer-footer">
            <button
              type="button"
              className="btn btn-danger-ghost"
              disabled={busyDelete}
              onClick={() => onDelete(item)}
            >
              Hapus
            </button>
            <div className="arsip-drawer-footer-right">
              <button
                type="button"
                className="btn btn-glass"
                disabled={busyDelete}
                onClick={() => onCopy(item)}
              >
                {item.type === "image" ? "Salin Tautan" : "Salin Teks"}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busyDelete}
                onClick={() => onDownload(item)}
              >
                Unduh
              </button>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
