"use client";

import { useState } from "react";
import { resolveOrchestratorAssetUrl } from "@/lib/orchestrator";
import { useBackdropClose } from "@/lib/useBackdropClose";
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

function renderInlineMarkdown(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[\s\S]+?\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} style={{ color: "var(--ink-primary)", fontWeight: 600 }}>
          {renderInlineMarkdown(token.slice(2, -2))}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return <em key={idx}>{token.slice(1, -1)}</em>;
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          style={{
            padding: "0.1rem 0.35rem",
            borderRadius: "4px",
            background: "rgba(255,255,255,0.08)",
            fontSize: "0.86em",
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return token;
  });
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
          {renderInlineMarkdown(trimmed.slice(2))}
        </h4>
      );
    }
    if (/^#{2,6}\s+/.test(trimmed)) {
      return (
        <h5 key={index} className="arsip-prose-h2">
          {renderInlineMarkdown(trimmed.replace(/^#{2,6}\s+/, ""))}
        </h5>
      );
    }
    if (trimmed === "---" || trimmed === "***") {
      return (
        <hr
          key={index}
          style={{
            border: "none",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            margin: "0.45rem 0",
          }}
        />
      );
    }
    if (trimmed === ">") {
      return <div key={index} style={{ height: "0.3rem" }} aria-hidden="true" />;
    }
    if (trimmed.startsWith("> ")) {
      return (
        <p
          key={index}
          style={{
            borderLeft: "2px solid rgba(16, 185, 129, 0.45)",
            paddingLeft: "0.75rem",
            color: "var(--ink-secondary)",
          }}
        >
          {renderInlineMarkdown(trimmed.slice(2))}
        </p>
      );
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      return (
        <p key={index} className="arsip-prose-bullet">
          {renderInlineMarkdown(trimmed.slice(2))}
        </p>
      );
    }
    const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (numberedMatch) {
      return (
        <p key={index} style={{ paddingLeft: "0.5rem" }}>
          <strong style={{ color: "var(--emerald-bright)", marginRight: "0.4rem" }}>
            {numberedMatch[1]}
          </strong>
          {renderInlineMarkdown(numberedMatch[2])}
        </p>
      );
    }
    return <p key={index}>{renderInlineMarkdown(line)}</p>;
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

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(
    onClose,
    !busyDelete
  );

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      aria-hidden={!open}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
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
