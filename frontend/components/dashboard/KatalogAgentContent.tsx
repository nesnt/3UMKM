"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOrchestrator } from "./OrchestratorContext";
import { ConfirmDialog } from "./ConfirmDialog";
import { CATALOG_AGENTS } from "./katalog-agent/agentCatalog";
import { AgentAvatar } from "./katalog-agent/AgentAvatar";
import { AgentDetailDialog } from "./katalog-agent/AgentDetailDialog";
import type {
  CatalogAgentCategory,
  CatalogAgentWorkState,
  ResolvedCatalogAgent,
} from "./katalog-agent/types";
import "./katalog-agent/katalog-agent.css";

type CategoryFilter = "Semua" | CatalogAgentCategory;

const CATEGORIES: readonly CategoryFilter[] = [
  "Semua",
  "Manajemen",
  "Keuangan",
  "Operasional",
  "Pemasaran",
  "Analisis",
];

const WORK_LABEL: Record<CatalogAgentWorkState, string> = {
  bekerja: "Sedang bekerja",
  standby: "Standby",
  menunggu: "Menunggu persetujuan",
};

export function KatalogAgentContent() {
  const {
    catalogAgents,
    problemCodes,
    officeOverrides,
    liveAgentKeys,
    waitingByOfficeKey,
    isRunning,
    toggleAgentActive,
  } = useOrchestrator();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("Semua");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    agent: ResolvedCatalogAgent;
    nextActive: boolean;
  } | null>(null);
  const [localActiveFallback, setLocalActiveFallback] = useState<
    Record<string, boolean>
  >({});

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const catRowRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [catScroll, setCatScroll] = useState({ left: false, right: false });

  const syncCatScroll = useCallback(() => {
    const el = catRowRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 4;
    const right = maxScroll > 4 && el.scrollLeft < maxScroll - 4;
    setCatScroll((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, []);

  useEffect(() => {
    const el = catRowRef.current;
    const frame = requestAnimationFrame(syncCatScroll);
    window.addEventListener("resize", syncCatScroll);
    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncCatScroll);
      ro.observe(el);
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", syncCatScroll);
      ro?.disconnect();
    };
  }, [syncCatScroll]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/") return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const problemSet = useMemo(() => new Set(problemCodes), [problemCodes]);

  const resolvedAgents: ResolvedCatalogAgent[] = useMemo(() => {
    const dbByCode = new Map(catalogAgents.map((item) => [item.code, item]));
    const liveKeySet = new Set(liveAgentKeys);

    return CATALOG_AGENTS.map((def) => {
      const dbMeta = dbByCode.get(def.backendCode);
      const aktif = def.lockedActive
        ? true
        : dbMeta
          ? dbMeta.is_active
          : (localActiveFallback[def.backendCode] ?? def.defaultActive);

      const override = officeOverrides[def.id];
      const hasWaiting =
        (waitingByOfficeKey[def.id]?.length ?? 0) > 0 ||
        dbMeta?.live_state === "waiting_approval";
      const isWorking =
        (def.lockedActive && isRunning) ||
        override?.activity === "kerja" ||
        liveKeySet.has(def.id) ||
        dbMeta?.live_state === "working";

      let kerja: CatalogAgentWorkState = "standby";
      if (aktif) {
        if (hasWaiting) {
          kerja = "menunggu";
        } else if (isWorking) {
          kerja = "bekerja";
        }
      }

      const aktivitasText = !aktif
        ? "Agent sedang dinonaktifkan."
        : override?.bubble ||
          override?.label ||
          dbMeta?.status_text ||
          def.aktivitasDefault[kerja];

      const matchedProblemIdx = def.problemCodes.findIndex((code) =>
        problemSet.has(code)
      );
      const rekomendasiLabel =
        matchedProblemIdx >= 0
          ? def.problemLabels[matchedProblemIdx] ||
            "Sesuai kebutuhan usahamu"
          : null;

      return {
        ...def,
        aktif,
        kerja,
        aktivitasText,
        rekomendasiLabel,
      };
    });
  }, [
    catalogAgents,
    isRunning,
    liveAgentKeys,
    localActiveFallback,
    officeOverrides,
    problemSet,
    waitingByOfficeKey,
  ]);

  const normalizedQuery = query.trim().toLowerCase();

  const matchesQuery = useCallback(
    (agent: ResolvedCatalogAgent) => {
      if (!normalizedQuery) return true;
      const haystack = [
        agent.nama,
        agent.kategori,
        agent.ringkas,
        ...agent.tugas,
        ...agent.keahlian,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    },
    [normalizedQuery]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      Semua: 0,
      Manajemen: 0,
      Keuangan: 0,
      Operasional: 0,
      Pemasaran: 0,
      Analisis: 0,
    };
    for (const agent of resolvedAgents) {
      if (!matchesQuery(agent)) continue;
      counts.Semua += 1;
      counts[agent.kategori] += 1;
    }
    return counts;
  }, [matchesQuery, resolvedAgents]);

  const filteredAgents = useMemo(
    () =>
      resolvedAgents.filter(
        (agent) =>
          (category === "Semua" || agent.kategori === category) &&
          matchesQuery(agent)
      ),
    [category, matchesQuery, resolvedAgents]
  );

  const activeAgents = useMemo(
    () => filteredAgents.filter((agent) => agent.aktif),
    [filteredAgents]
  );

  const inactiveAgents = useMemo(
    () => filteredAgents.filter((agent) => !agent.aktif),
    [filteredAgents]
  );

  const selectedAgent = useMemo(
    () => resolvedAgents.find((agent) => agent.id === selectedId) ?? null,
    [resolvedAgents, selectedId]
  );

  const executeToggleActive = useCallback(
    async (agent: ResolvedCatalogAgent, nextActive: boolean) => {
      setBusyCode(agent.backendCode);
      const existsInDb = catalogAgents.some(
        (item) => item.code === agent.backendCode
      );
      const prevFallback = localActiveFallback[agent.backendCode];
      try {
        if (!existsInDb) {
          setLocalActiveFallback((prev) => ({
            ...prev,
            [agent.backendCode]: nextActive,
          }));
        }
        const ok = await toggleAgentActive(agent.backendCode, nextActive);
        if (!ok && !existsInDb) {
          setLocalActiveFallback((prev) => {
            const next = { ...prev };
            if (prevFallback === undefined) {
              delete next[agent.backendCode];
            } else {
              next[agent.backendCode] = prevFallback;
            }
            return next;
          });
        }
      } finally {
        setBusyCode(null);
      }
    },
    [catalogAgents, localActiveFallback, toggleAgentActive]
  );

  const handleToggleActive = useCallback(
    (agent: ResolvedCatalogAgent, nextActive: boolean) => {
      setConfirmTarget({ agent, nextActive });
    },
    []
  );

  const handleResetFilters = useCallback(() => {
    setQuery("");
    setCategory("Semua");
  }, []);

  const hasFilter = Boolean(normalizedQuery) || category !== "Semua";

  const renderCard = (agent: ResolvedCatalogAgent) => {
    const isBusy = busyCode === agent.backendCode;
    return (
      <li
        key={agent.id}
        className={`glass-panel ka-agent-card${agent.aktif ? "" : " is-inactive"}`}
      >
        <div className="ka-card-dim">
          <div
            className="ka-card-media"
            style={
              {
                "--c1": agent.warna[0],
                "--c2": agent.warna[1],
              } as React.CSSProperties
            }
          >
            <AgentAvatar
              spec={agent.avatar}
              agentId={agent.id}
              inactive={!agent.aktif}
            />
            {agent.aktif ? (
              <span className={`ka-status-badge st-${agent.kerja}`}>
                {WORK_LABEL[agent.kerja]}
              </span>
            ) : (
              <span className="ka-status-badge ka-status-nonaktif">
                Tidak Aktif
              </span>
            )}
          </div>

          <div className="ka-card-info">
            <div className="ka-card-title-group">
              <div className="ka-name-row">
                <h3 className="ka-agent-name">{agent.nama}</h3>
                {agent.rekomendasiLabel && (
                  <span
                    className="ka-reco-star"
                    title={`Disarankan untuk: ${agent.rekomendasiLabel}`}
                  >
                    ★ Disarankan
                  </span>
                )}
              </div>
              <p className="ka-agent-category">Agen {agent.kategori}</p>
              <p className="ka-work-line" title={agent.aktivitasText}>
                {agent.aktivitasText}
              </p>
            </div>

            <p className="ka-task-label">Tugas</p>
            <ul
              className="ka-task-list"
              style={
                {
                  "--avatar-end": agent.warna[1],
                } as React.CSSProperties
              }
            >
              {agent.tugas.slice(0, 2).map((task) => (
                <li key={task}>{task}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="ka-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSelectedId(agent.id)}
          >
            Detail
          </button>
          {agent.lockedActive ? (
            <button
              type="button"
              className="btn btn-secondary"
              disabled
              title="Manager utama selalu aktif untuk mengoordinasikan tim"
            >
              Manager Inti
            </button>
          ) : (
            <button
              type="button"
              className={agent.aktif ? "btn btn-secondary" : "btn btn-primary"}
              disabled={isBusy}
              onClick={() => void handleToggleActive(agent, !agent.aktif)}
            >
              {isBusy
                ? "Menyimpan..."
                : agent.aktif
                  ? "Nonaktifkan"
                  : "Aktifkan"}
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="ka-root">
      <div className="glass-panel ka-toolbar">
        <div className="ka-search-field">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={searchInputRef}
            type="search"
            className="ka-search-input"
            placeholder="Cari agent atau tugas..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cari agent atau tugas"
          />
          <kbd className="ka-search-kbd">/</kbd>
        </div>

        <div className="ka-toolbar-cats">
          <div
            className={`ka-category-wrap${catScroll.left ? " can-left" : ""}${catScroll.right ? " can-right" : ""}`}
          >
            <div
              ref={catRowRef}
              className="ka-category-row"
              role="group"
              aria-label="Filter kategori"
              onScroll={syncCatScroll}
              onWheel={(e) => {
                const el = catRowRef.current;
                if (!el || el.scrollWidth <= el.clientWidth) return;
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  e.preventDefault();
                  el.scrollLeft += e.deltaY;
                }
              }}
              onMouseDown={(e) => {
                const el = catRowRef.current;
                if (!el || el.scrollWidth <= el.clientWidth) return;
                dragStateRef.current = {
                  active: true,
                  startX: e.clientX,
                  startScrollLeft: el.scrollLeft,
                  moved: false,
                };
              }}
              onMouseMove={(e) => {
                const st = dragStateRef.current;
                const el = catRowRef.current;
                if (!st.active || !el) return;
                const dx = e.clientX - st.startX;
                if (Math.abs(dx) > 5) st.moved = true;
                if (st.moved) {
                  el.scrollLeft = st.startScrollLeft - dx;
                }
              }}
              onMouseUp={() => {
                dragStateRef.current.active = false;
              }}
              onMouseLeave={() => {
                dragStateRef.current.active = false;
              }}
            >
              {CATEGORIES.map((cat) => {
                const count = categoryCounts[cat];
                const pressed = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    className="ka-filter-pill"
                    aria-pressed={pressed}
                    data-empty={count === 0 ? "true" : undefined}
                    onClick={() => {
                      if (dragStateRef.current.moved) {
                        dragStateRef.current.moved = false;
                        return;
                      }
                      setCategory(cat);
                    }}
                  >
                    <span>{cat}</span>
                    <span className="ka-pill-count">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {hasFilter && (
            <button
              type="button"
              className="ka-reset-link"
              onClick={handleResetFilters}
            >
              Reset filter
            </button>
          )}
        </div>
      </div>

      {filteredAgents.length === 0 ? (
        <div className="glass-panel ka-empty-state">
          <h2>Tidak ada agent yang cocok</h2>
          <p>
            Coba ubah kata kunci pencarian atau pilih kategori lain untuk melihat
            daftar agent yang tersedia.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleResetFilters}
          >
            Tampilkan semua agent
          </button>
        </div>
      ) : (
        <div className="ka-agent-lists">
          {activeAgents.length > 0 && (
            <section className="ka-agent-section" aria-label="Agent Aktif">
              <div className="ka-section-head">
                <span className="ka-live-dot" aria-hidden="true" />
                <h2>Agent Aktif</h2>
                <span className="ka-section-count">{activeAgents.length}</span>
                <p className="ka-section-hint">
                  Agent aktif tampil di Beranda dan siap menerima tugas dari
                  Command Center.
                </p>
              </div>
              <ul className="ka-agent-grid">{activeAgents.map(renderCard)}</ul>
            </section>
          )}

          {inactiveAgents.length > 0 && (
            <section
              className="ka-agent-section"
              aria-label="Agent Tidak Aktif"
            >
              <div className="ka-section-head">
                <span className="ka-live-dot is-off" aria-hidden="true" />
                <h2>Agent Tidak Aktif</h2>
                <span className="ka-section-count">
                  {inactiveAgents.length}
                </span>
                <p className="ka-section-hint">
                  Agent nonaktif tidak tampil di Beranda. Aktifkan kapan saja
                  saat dibutuhkan.
                </p>
              </div>
              <ul className="ka-agent-grid">
                {inactiveAgents.map(renderCard)}
              </ul>
            </section>
          )}
        </div>
      )}

      <AgentDetailDialog
        agent={selectedAgent}
        busy={busyCode !== null && busyCode === selectedAgent?.backendCode}
        onClose={() => setSelectedId(null)}
        onToggleActive={(agent, nextActive) =>
          handleToggleActive(agent, nextActive)
        }
      />

      <ConfirmDialog
        open={confirmTarget !== null}
        title={
          confirmTarget
            ? confirmTarget.nextActive
              ? `Aktifkan ${confirmTarget.agent.nama}?`
              : `Nonaktifkan ${confirmTarget.agent.nama}?`
            : ""
        }
        description={
          confirmTarget
            ? confirmTarget.nextActive
              ? `${confirmTarget.agent.nama} akan tampil di Beranda dan siap menerima tugas dari Command Center.`
              : `${confirmTarget.agent.nama} akan berhenti menerima tugas baru dan tidak tampil di Beranda sampai diaktifkan kembali.`
            : ""
        }
        confirmLabel={confirmTarget?.nextActive ? "Ya, Aktifkan" : "Ya, Nonaktifkan"}
        cancelLabel="Tidak"
        busyLabel="Menyimpan…"
        tone={confirmTarget?.nextActive ? "primary" : "danger"}
        busy={
          confirmTarget !== null &&
          busyCode === confirmTarget.agent.backendCode
        }
        onCancel={() => {
          if (!busyCode) setConfirmTarget(null);
        }}
        onConfirm={() => {
          if (!confirmTarget) return;
          const target = confirmTarget;
          void executeToggleActive(target.agent, target.nextActive).then(() => {
            setConfirmTarget(null);
          });
        }}
      />
    </div>
  );
}
