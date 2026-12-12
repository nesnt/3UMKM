"use client";

import { useEffect, useMemo, useState } from "react";
import { deleteArchiveItem } from "@/lib/orchestrator/client";
import { createClient } from "@/lib/supabase";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDashboard } from "./DashboardContext";
import { TablePagination } from "./TablePagination";
import {
  ArsipPreviewDrawer,
  CONTENT_TYPE_META,
  formatArchiveDateTime,
  resolveArchiveImageUrl,
  type ArchiveAgentMeta,
  type ArchiveContentType,
  type ArchiveFileMeta,
  type ArchiveItemRecord,
} from "./arsip/ArsipPreviewDrawer";
import "./arsip/arsip.css";

type TypeFilter = "all" | ArchiveContentType;
type DatePreset = "all" | "today" | "7d" | "30d";
type SortOrder = "newest" | "oldest" | "title_asc";

function toLocalDateKey(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toSafeFileSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "arsip-ai";
}

function getPreviewSnippet(item: ArchiveItemRecord): string {
  if (item.type === "image") {
    return item.file?.original_name || "Poster promosi siap lihat & unduh";
  }
  const clean = (item.body || "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "Tidak ada ringkasan teks.";
  return clean;
}

function formatArchiveTextForDownload(rawBody: string, title?: string | null): string {
  const lines = rawBody.split(/\r?\n/);
  const cleanedLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return "";

    const stripInline = (s: string) =>
      s
        .replace(/\*\*([\s\S]+?)\*\*/g, "$1")
        .replace(/\*([^*\n]+)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1");

    const h1 = trimmed.match(/^#\s+(.*)$/);
    if (h1) {
      const heading = stripInline(h1[1] || "").toUpperCase();
      return `${heading}\n${"=".repeat(Math.min(48, Math.max(8, heading.length)))}`;
    }
    const hSub = trimmed.match(/^#{2,6}\s+(.*)$/);
    if (hSub) {
      const heading = stripInline(hSub[1] || "");
      return `\n${heading}\n${"-".repeat(Math.min(40, Math.max(6, heading.length)))}`;
    }
    if (trimmed === "---" || trimmed === "***") {
      return "----------------------------------------";
    }
    if (trimmed === ">") return "";
    if (trimmed.startsWith("> ")) {
      return `  ${stripInline(trimmed.slice(2))}`;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      return `• ${stripInline(trimmed.slice(2))}`;
    }
    return stripInline(line);
  });

  const bodyClean = cleanedLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const cleanTitle = (title || "").trim();
  if (
    cleanTitle &&
    !bodyClean.toLowerCase().startsWith(cleanTitle.toLowerCase())
  ) {
    const upper = cleanTitle.toUpperCase();
    return `${upper}\n${"=".repeat(Math.min(48, Math.max(8, upper.length)))}\n\n${bodyClean}\n`;
  }
  return `${bodyClean}\n`;
}

function renderTypeGlyph(type: ArchiveContentType) {
  if (type === "image") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    );
  }
  if (type === "caption") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  if (type === "document") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export function ArsipContent() {
  const { business, authLoading, showToast, dataSyncTick, bumpDataSync } = useDashboard();
  const businessId = business?.id ?? null;

  const [items, setItems] = useState<ArchiveItemRecord[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  // Filter & Paginasi (F-31)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customDate, setCustomDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Drawer & Dialog Hapus (F-32)
  const [previewItem, setPreviewItem] = useState<ArchiveItemRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ArchiveItemRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const expectedLoadKey = businessId ? `${businessId}:${dataSyncTick}` : null;

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setNowMs(Date.now());
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!businessId) return;
    const supabase = createClient();
    const channelName = `arsip-live-${businessId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "generated_content",
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          bumpDataSync();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [businessId, bumpDataSync]);

  useEffect(() => {
    if (!businessId) return;
    let active = true;
    const targetKey = `${businessId}:${dataSyncTick}`;

    async function loadArchive() {
      const supabase = createClient();
      try {
        const [{ data: contentRows, error: contentErr }, { data: agentRows }] =
          await Promise.all([
            supabase
              .from("generated_content")
              .select("id, business_id, agent_id, task_id, type, title, body, file_id, created_at")
              .eq("business_id", businessId!)
              .order("created_at", { ascending: false })
              .limit(100)
              .returns<
                Array<{
                  id: string;
                  business_id: string;
                  agent_id: number | null;
                  task_id: string | null;
                  type: ArchiveContentType;
                  title: string | null;
                  body: string | null;
                  file_id: string | null;
                  created_at: string;
                }>
              >(),
            supabase
              .from("agents")
              .select("id, code, name, character_color")
              .returns<ArchiveAgentMeta[]>(),
          ]);

        if (!active) return;

        if (contentErr) {
          setErrorMsg(contentErr.message || "Gagal memuat data arsip dari server.");
          setLoadedKey(targetKey);
          return;
        }

        const safeRows = contentRows || [];
        const fileIds = Array.from(
          new Set(safeRows.map((row) => row.file_id).filter((id): id is string => Boolean(id)))
        );

        let filesById = new Map<string, ArchiveFileMeta>();
        if (fileIds.length > 0) {
          const { data: fileRows } = await supabase
            .from("files")
            .select("id, storage_path, mime_type, original_name, size_bytes")
            .in("id", fileIds)
            .returns<ArchiveFileMeta[]>();

          if (!active) return;
          filesById = new Map((fileRows || []).map((file) => [file.id, file]));
        }

        const agentsById = new Map((agentRows || []).map((agent) => [agent.id, agent]));

        const enriched: ArchiveItemRecord[] = safeRows.map((row) => ({
          ...row,
          agent: row.agent_id ? agentsById.get(row.agent_id) || null : null,
          file: row.file_id ? filesById.get(row.file_id) || null : null,
        }));

        const pathByItemId = new Map<string, string>();
        for (const row of enriched) {
          if (row.type !== "image") continue;
          const filePath = row.file?.storage_path?.trim();
          if (filePath) {
            pathByItemId.set(row.id, filePath);
            continue;
          }
          const bodyVal = row.body?.trim() || "";
          const m = bodyVal.match(/\/storage\/v1\/object\/(?:public|sign)\/archives\/([^?]+)/);
          if (m?.[1]) {
            pathByItemId.set(row.id, decodeURIComponent(m[1]));
          }
        }

        if (pathByItemId.size > 0) {
          const uniquePaths = Array.from(new Set(pathByItemId.values()));
          const { data: signedList } = await supabase.storage
            .from("archives")
            .createSignedUrls(uniquePaths, 3600);
          if (!active) return;
          if (signedList && signedList.length > 0) {
            const signedByPath = new Map<string, string>();
            for (const entry of signedList) {
              if (entry.path && entry.signedUrl) {
                signedByPath.set(entry.path, entry.signedUrl);
              }
            }
            for (const row of enriched) {
              const sp = pathByItemId.get(row.id);
              const signed = sp ? signedByPath.get(sp) : undefined;
              if (signed) {
                row.body = signed;
              }
            }
          }
        }

        setErrorMsg(null);
        setItems(enriched);
        setLoadedKey(targetKey);
      } catch {
        if (!active) return;
        setErrorMsg("Terjadi kesalahan saat memuat daftar arsip.");
        setLoadedKey(targetKey);
      }
    }

    void loadArchive();
    return () => {
      active = false;
    };
  }, [businessId, dataSyncTick]);

  const isLoading =
    authLoading || (Boolean(expectedLoadKey) && loadedKey !== expectedLoadKey);

  // Hitungan statistik ringkasan & pill tipe
  const counts = useMemo(() => {
    const byType: Record<ArchiveContentType, number> = {
      image: 0,
      caption: 0,
      document: 0,
      report: 0,
    };
    items.forEach((item) => {
      byType[item.type] += 1;
    });
    return {
      total: items.length,
      image: byType.image,
      caption: byType.caption,
      document: byType.document,
      report: byType.report,
    };
  }, [items]);

  // Filter & pengurutan arsip
  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const todayKey = nowMs !== null ? toLocalDateKey(nowMs) : "";

    const result = items.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) {
        return false;
      }

      if (customDate) {
        if (toLocalDateKey(item.created_at) !== customDate) {
          return false;
        }
      } else if (datePreset !== "all" && nowMs !== null) {
        const createdMs = new Date(item.created_at).getTime();
        if (Number.isNaN(createdMs)) return false;

        if (datePreset === "today") {
          if (toLocalDateKey(createdMs) !== todayKey) return false;
        } else if (datePreset === "7d") {
          if (nowMs - createdMs > 7 * 86_400_000) return false;
        } else if (datePreset === "30d") {
          if (nowMs - createdMs > 30 * 86_400_000) return false;
        }
      }

      if (keyword) {
        const titleMatch = (item.title || "").toLowerCase().includes(keyword);
        const bodyMatch = (item.body || "").toLowerCase().includes(keyword);
        const agentMatch = (item.agent?.name || "").toLowerCase().includes(keyword);
        if (!titleMatch && !bodyMatch && !agentMatch) {
          return false;
        }
      }

      return true;
    });

    result.sort((a, b) => {
      if (sortOrder === "title_asc") {
        return (a.title || "").localeCompare(b.title || "", "id-ID");
      }
      const timeA = new Date(a.created_at).getTime() || 0;
      const timeB = new Date(b.created_at).getTime() || 0;
      return sortOrder === "oldest" ? timeA - timeB : timeB - timeA;
    });

    return result;
  }, [items, typeFilter, datePreset, customDate, searchQuery, sortOrder, nowMs]);

  const { minDateKey, maxDateKey } = useMemo(() => {
    if (nowMs === null) {
      return { minDateKey: undefined, maxDateKey: undefined };
    }
    const minD = new Date(nowMs);
    minD.setFullYear(minD.getFullYear() - 1);
    return {
      minDateKey: toLocalDateKey(minD.getTime()),
      maxDateKey: toLocalDateKey(nowMs),
    };
  }, [nowMs]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  // --- Handlers: F-32 Salin, Download, Hapus ---
  const handleCopyItem = async (item: ArchiveItemRecord) => {
    const textToCopy =
      item.type === "image"
        ? resolveArchiveImageUrl(item) || item.body || item.title || ""
        : item.body || item.title || "";

    if (!textToCopy) {
      showToast("Tidak ada konten teks untuk disalin");
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const area = document.createElement("textarea");
        area.value = textToCopy;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      showToast(
        item.type === "image"
          ? "Tautan gambar disalin ke clipboard"
          : "Teks arsip disalin ke clipboard"
      );
    } catch {
      showToast("Gagal menyalin ke clipboard browser");
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  };

  const handleDownloadItem = async (item: ArchiveItemRecord) => {
    const baseName = toSafeFileSlug(item.title || CONTENT_TYPE_META[item.type].label);

    if (item.type === "image") {
      const imageUrl = resolveArchiveImageUrl(item);
      if (!imageUrl) {
        showToast("URL gambar arsip tidak tersedia");
        return;
      }

      const extMatch = imageUrl.split("?")[0].match(/\.(svg|png|jpg|jpeg|webp)$/i);
      const ext = extMatch ? extMatch[1].toLowerCase() : "svg";

      try {
        const res = await fetch(imageUrl);
        if (!res.ok) throw new Error("fetch_failed");
        const blob = await res.blob();
        triggerBlobDownload(blob, `${baseName}.${ext}`);
        showToast("Gambar arsip berhasil diunduh");
      } catch {
        window.open(imageUrl, "_blank", "noopener,noreferrer");
        showToast("Membuka tautan gambar untuk diunduh");
      }
      return;
    }

    const contentText = item.body?.trim() || item.title?.trim() || "";
    if (!contentText) {
      showToast("Isi konten kosong, tidak dapat diunduh");
      return;
    }

    const fullText = formatArchiveTextForDownload(contentText, item.title);

    triggerBlobDownload(
      new Blob([fullText], { type: "text/plain;charset=utf-8" }),
      `${baseName}.txt`
    );
    showToast("Berkas .txt berhasil diunduh");
  };

  const handleConfirmDelete = async () => {
    if (!businessId || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      try {
        await deleteArchiveItem(businessId, deleteTarget.id);
      } catch {
        const supabase = createClient();
        const { error } = await supabase
          .from("generated_content")
          .delete()
          .eq("id", deleteTarget.id)
          .eq("business_id", businessId);

        if (error) {
          showToast(error.message || "Gagal menghapus item arsip");
          return;
        }
      }

      setItems((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      if (previewItem?.id === deleteTarget.id) {
        setPreviewItem(null);
      }
      setDeleteTarget(null);
      showToast("Item arsip berhasil dihapus");
    } catch {
      showToast("Terjadi kesalahan saat menghapus arsip");
    } finally {
      setDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="arsip-page" aria-busy="true">
        <div className="glass-panel stat-strip arsip-stat-strip">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="stat-cell">
              <span className="skeleton-line" style={{ width: "45%", height: 11 }} />
              <span className="skeleton-line" style={{ width: "60%", height: 22 }} />
              <span className="skeleton-line" style={{ width: "55%", height: 11 }} />
            </div>
          ))}
        </div>
        <div className="glass-panel" style={{ padding: "1.4rem" }}>
          <span className="skeleton-line" style={{ width: "35%", height: 16 }} />
          <span className="skeleton-line" style={{ width: "100%", height: 52, marginTop: 16 }} />
          <span className="skeleton-line" style={{ width: "100%", height: 52, marginTop: 10 }} />
          <span className="skeleton-line" style={{ width: "100%", height: 52, marginTop: 10 }} />
        </div>
      </div>
    );
  }

  if (!businessId) {
    return (
      <div className="glass-panel" style={{ padding: "1.6rem" }}>
        <h2 className="panel-title">Profil Usaha Belum Tersedia</h2>
        <p className="panel-caption" style={{ marginTop: "0.4rem" }}>
          Silakan selesaikan onboarding usaha terlebih dahulu untuk melihat arsip konten AI Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="arsip-page">
      {errorMsg ? (
        <div className="error-banner" role="alert">
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Ringkasan KPI Arsip (F-30) */}
      <section className="glass-panel stat-strip arsip-stat-strip" aria-label="Ringkasan arsip konten AI">
        <div className="stat-cell">
          <span className="stat-label">Total Arsip AI</span>
          <div className="stat-value-row">
            <span className="stat-value">{counts.total}</span>
          </div>
          <span className="stat-qualifier">Seluruh materi tersimpan</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Gambar & Poster</span>
          <div className="stat-value-row">
            <span className="stat-value">{counts.image}</span>
          </div>
          <span className="stat-qualifier">Desain promosi visual</span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Caption & Dokumen</span>
          <div className="stat-value-row">
            <span className="stat-value">{counts.caption + counts.document}</span>
          </div>
          <span className="stat-qualifier">
            {counts.caption} caption · {counts.document} dokumen
          </span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Laporan Agen</span>
          <div className="stat-value-row">
            <span className="stat-value">{counts.report}</span>
          </div>
          <span className="stat-qualifier">Keuangan & analisis bisnis</span>
        </div>
      </section>

      {/* Filter Tanggal & Urutan (F-31) */}
      <div className="arsip-toolbar-filters">
        <div className="arsip-segmented-wrap">
          <div className="segmented" role="group" aria-label="Filter rentang tanggal arsip">
            {[
              { id: "all", label: "Semua Waktu" },
              { id: "today", label: "Hari Ini" },
              { id: "7d", label: "7 Hari" },
              { id: "30d", label: "30 Hari" },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="seg-btn"
                aria-pressed={!customDate && datePreset === preset.id}
                onClick={() => {
                  setCustomDate("");
                  setDatePreset(preset.id as DatePreset);
                  setPage(1);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="arsip-date-sort-group">
          <input
            type="date"
            aria-label="Filter tanggal spesifik"
            className="text-input arsip-date-input"
            min={minDateKey}
            max={maxDateKey}
            value={customDate}
            onChange={(e) => {
              let nextDate = e.target.value;
              if (nextDate && maxDateKey && nextDate > maxDateKey) {
                nextDate = maxDateKey;
                showToast("Tanggal arsip maksimal hari ini");
              } else if (nextDate && minDateKey && nextDate < minDateKey) {
                nextDate = minDateKey;
                showToast("Filter tanggal maksimal 1 tahun ke belakang");
              }
              setCustomDate(nextDate);
              setPage(1);
            }}
          />
          {customDate ? (
            <button
              type="button"
              className="btn btn-glass arsip-clear-date-btn"
              onClick={() => {
                setCustomDate("");
                setPage(1);
              }}
            >
              Reset
            </button>
          ) : null}
          <select
            aria-label="Urutkan arsip"
            className="select-input arsip-sort-select"
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as SortOrder);
              setPage(1);
            }}
          >
            <option value="newest">Urutkan: Terbaru</option>
            <option value="oldest">Urutkan: Terlama</option>
            <option value="title_asc">Urutkan: Judul (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Panel Daftar Arsip (F-30, F-31, F-32) */}
      <section className="glass-panel" aria-labelledby="arsip-list-heading">
        <div className="panel-header">
          <div>
            <h2 id="arsip-list-heading" className="panel-title">
              Arsip Hasil Generate AI
            </h2>
            <p className="panel-caption">
              Klik judul untuk membaca pratinjau lengkap, atau gunakan tombol cepat untuk salin, unduh, dan hapus.
            </p>
          </div>
          <span className="status-badge status-building">
            {filteredItems.length} item
          </span>
        </div>

        {/* Toolbar Pencarian & Filter Tipe */}
        <div className="table-toolbar">
          <div className="table-filters" role="group" aria-label="Filter tipe konten arsip">
            {[
              { id: "all", label: `Semua (${counts.total})` },
              { id: "image", label: `Gambar (${counts.image})` },
              { id: "caption", label: `Caption (${counts.caption})` },
              { id: "document", label: `Dokumen (${counts.document})` },
              { id: "report", label: `Laporan (${counts.report})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className="filter-pill"
                aria-pressed={typeFilter === pill.id}
                onClick={() => {
                  setTypeFilter(pill.id as TypeFilter);
                  setPage(1);
                }}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="search-field">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              className="text-input"
              placeholder="Cari judul, isi, atau agen..."
              aria-label="Cari item arsip"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {paginatedItems.length === 0 ? (
          <div className="arsip-empty">
            <p className="arsip-empty-title">
              {items.length === 0
                ? "Belum Ada Arsip Hasil Generate"
                : "Tidak Ada Arsip yang Cocok"}
            </p>
            <p className="arsip-empty-desc">
              {items.length === 0
                ? "Poster, caption promosi, rencana promo, dan laporan yang dibuat lewat Command Center akan otomatis tersimpan di sini."
                : "Coba ubah filter tipe konten, rentang tanggal, atau kata kunci pencarian Anda."}
            </p>
          </div>
        ) : (
          <>
            {/* Tabel Desktop */}
            <div className="ledger-scroll arsip-table-desktop">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Materi / Judul</th>
                    <th>Tipe</th>
                    <th>Agen Pembuat</th>
                    <th>Dibuat</th>
                    <th style={{ textAlign: "right" }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.map((item) => {
                    const typeMeta = CONTENT_TYPE_META[item.type];
                    return (
                      <tr
                        key={item.id}
                        style={{ cursor: "pointer" }}
                        onClick={() => setPreviewItem(item)}
                      >
                        <td>
                          <div className="arsip-title-cell">
                            <span className="arsip-type-glyph" aria-hidden="true">
                              {renderTypeGlyph(item.type)}
                            </span>
                            <div className="arsip-title-copy">
                              <span className="arsip-item-title">
                                {item.title?.trim() || "Konten AI Tanpa Judul"}
                              </span>
                              <span className="arsip-item-snippet">
                                {getPreviewSnippet(item)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${typeMeta.badgeClass}`}>
                            {typeMeta.label}
                          </span>
                        </td>
                        <td>
                          <span className="arsip-agent-pill">
                            <span
                              className="arsip-agent-dot"
                              style={{
                                backgroundColor:
                                  item.agent?.character_color || "var(--series-1)",
                              }}
                              aria-hidden="true"
                            />
                            <span>{item.agent?.name || "Sistem AI"}</span>
                          </span>
                        </td>
                        <td style={{ whiteSpace: "nowrap", color: "var(--ink-muted)", fontSize: "0.8rem" }}>
                          {formatArchiveDateTime(item.created_at)}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div
                            className="arsip-row-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="row-action-btn arsip-icon-btn"
                              aria-label={`Lihat ${item.title || "arsip"}`}
                              title="Lihat Pratinjau"
                              onClick={() => setPreviewItem(item)}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="row-action-btn arsip-icon-btn"
                              aria-label={`Salin ${item.title || "arsip"}`}
                              title={item.type === "image" ? "Salin Tautan" : "Salin Teks"}
                              onClick={() => void handleCopyItem(item)}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="row-action-btn arsip-icon-btn"
                              aria-label={`Unduh ${item.title || "arsip"}`}
                              title="Unduh"
                              onClick={() => void handleDownloadItem(item)}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="row-action-btn arsip-icon-btn is-danger"
                              aria-label={`Hapus ${item.title || "arsip"}`}
                              title="Hapus"
                              onClick={() => setDeleteTarget(item)}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                <path d="M10 11v6" />
                                <path d="M14 11v6" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Daftar Mobile */}
            <div className="arsip-mobile-list" role="list" aria-label="Daftar arsip seluler">
              {paginatedItems.map((item) => {
                const typeMeta = CONTENT_TYPE_META[item.type];
                return (
                  <div key={item.id} role="listitem" className="arsip-mobile-item">
                    <div className="arsip-mobile-head">
                      <div className="arsip-title-copy">
                        <span className="arsip-item-title">
                          {item.title?.trim() || "Konten AI Tanpa Judul"}
                        </span>
                        <span className="arsip-item-snippet">
                          {getPreviewSnippet(item)}
                        </span>
                      </div>
                      <span className={`status-badge ${typeMeta.badgeClass}`}>
                        {typeMeta.label}
                      </span>
                    </div>

                    <div className="arsip-mobile-meta">
                      <span className="arsip-agent-pill">
                        <span
                          className="arsip-agent-dot"
                          style={{
                            backgroundColor:
                              item.agent?.character_color || "var(--series-1)",
                          }}
                          aria-hidden="true"
                        />
                        <span>{item.agent?.name || "Sistem AI"}</span>
                      </span>
                      <span>{formatArchiveDateTime(item.created_at)}</span>
                    </div>

                    <div className="arsip-mobile-actions">
                      <button
                        type="button"
                        className="row-action-btn arsip-mobile-preview-btn"
                        onClick={() => setPreviewItem(item)}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        <span>Lihat Pratinjau</span>
                      </button>

                      <div className="arsip-row-actions">
                        <button
                          type="button"
                          className="row-action-btn arsip-icon-btn"
                          aria-label={`Salin ${item.title || "arsip"}`}
                          title={item.type === "image" ? "Salin Tautan" : "Salin Teks"}
                          onClick={() => void handleCopyItem(item)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="row-action-btn arsip-icon-btn"
                          aria-label={`Unduh ${item.title || "arsip"}`}
                          title="Unduh"
                          onClick={() => void handleDownloadItem(item)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="row-action-btn arsip-icon-btn is-danger"
                          aria-label={`Hapus ${item.title || "arsip"}`}
                          title="Hapus"
                          onClick={() => setDeleteTarget(item)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <TablePagination
              totalItems={filteredItems.length}
              page={safePage}
              pageSize={pageSize}
              itemLabel="arsip"
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </>
        )}
      </section>

      {/* Drawer Pratinjau (F-32) */}
      <ArsipPreviewDrawer
        item={previewItem}
        busyDelete={deleting}
        onClose={() => setPreviewItem(null)}
        onCopy={(item) => void handleCopyItem(item)}
        onDownload={(item) => void handleDownloadItem(item)}
        onDelete={(item) => setDeleteTarget(item)}
      />

      {/* Dialog Konfirmasi Hapus (F-32) */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Item Arsip?"
        description={
          deleteTarget
            ? `Konten "${deleteTarget.title?.trim() || "Arsip AI"}" akan dihapus permanen dari daftar arsip.`
            : ""
        }
        confirmLabel="Hapus Arsip"
        cancelLabel="Batal"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
