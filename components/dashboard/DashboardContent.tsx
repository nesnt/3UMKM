"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "./DashboardContext";
import { InspectorDrawer } from "./InspectorDrawer";
import { StatusBadge } from "./StatusBadge";
import { VelocityChart } from "./VelocityChart";
import { formatAge, formatNumber, RANGE_DATASETS } from "./data";
import type { ProjectStatus, RangeKey, SeriesKey, SortKey } from "./types";

type StatusFilter = "all" | ProjectStatus;

const VALID_STATUS: StatusFilter[] = [
  "all",
  "live",
  "building",
  "paused",
  "failed",
];
const VALID_SORT: SortKey[] = ["updated", "name", "requests", "duration"];

export function DashboardContent() {
  const {
    projects,
    loading,
    openCreateDialog,
    triggerRefresh,
    redeployProject,
    togglePauseProject,
    deleteProject,
  } = useDashboard();

  const [range, setRange] = useState<RangeKey>("30d");
  const [series, setSeries] = useState<SeriesKey>("deployments");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("updated");
  const [showError, setShowError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openFrameRef = useRef<number | null>(null);

  // Hydrate initial filter state from URL query params after mount
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const pRange = params.get("range") as RangeKey | null;
      const pSeries = params.get("series");
      const pStatus = params.get("status") as StatusFilter | null;
      const pSearch = params.get("q");
      const pSort = params.get("sort") as SortKey | null;

      if (pRange && pRange in RANGE_DATASETS) setRange(pRange);
      if (pSeries === "requests") setSeries("requests");
      if (pStatus && VALID_STATUS.includes(pStatus)) setStatus(pStatus);
      if (pSearch) setSearch(pSearch);
      if (pSort && VALID_SORT.includes(pSort)) setSort(pSort);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const syncUrl = useCallback(
    (nextState: {
      range: RangeKey;
      series: SeriesKey;
      status: StatusFilter;
      search: string;
      sort: SortKey;
    }) => {
      const next = new URLSearchParams();
      if (nextState.range !== "30d") next.set("range", nextState.range);
      if (nextState.series !== "deployments") {
        next.set("series", nextState.series);
      }
      if (nextState.status !== "all") next.set("status", nextState.status);
      if (nextState.search) next.set("q", nextState.search);
      if (nextState.sort !== "updated") next.set("sort", nextState.sort);
      const query = next.toString();
      const url = query
        ? `${window.location.pathname}?${query}`
        : window.location.pathname;
      try {
        window.history.replaceState(null, "", url);
      } catch {
        // Ignore history restriction errors
      }
    },
    []
  );

  const handleOpenInspector = useCallback((id: string) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (openFrameRef.current) cancelAnimationFrame(openFrameRef.current);
    setSelectedId(id);
    openFrameRef.current = requestAnimationFrame(() => {
      setDrawerOpen(true);
    });
  }, []);

  const handleCloseInspector = useCallback(() => {
    if (openFrameRef.current) cancelAnimationFrame(openFrameRef.current);
    setDrawerOpen(false);
    closeTimerRef.current = setTimeout(() => {
      setSelectedId(null);
    }, 220);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      if (openFrameRef.current) cancelAnimationFrame(openFrameRef.current);
    };
  }, []);

  const data = RANGE_DATASETS[range];
  const liveCount = useMemo(
    () => projects.filter((p) => p.status === "live").length,
    [projects]
  );

  const latestFeed = useMemo(
    () =>
      [...projects]
        .sort((a, b) => a.updatedMins - b.updatedMins)
        .slice(0, 4),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.domain.toLowerCase().includes(q) ||
        p.branch.toLowerCase().includes(q) ||
        p.env.toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "requests") return b.requests - a.requests;
      if (sort === "duration") return a.duration - b.duration;
      return a.updatedMins - b.updatedMins;
    });
  }, [projects, search, sort, status]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedId) ?? null,
    [projects, selectedId]
  );

  const [allocProd, allocPrev, allocStag, allocQueue] = data.alloc;

  return (
    <>
      {/* Toolbar: Date Window + Sample Tag */}
      <div className="workspace-toolbar">
        <div
          className="segmented"
          role="group"
          aria-label="Reporting window"
        >
          {(["7d", "30d", "90d"] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className="seg-btn"
              data-range={key}
              aria-pressed={range === key}
              onClick={() => {
                setRange(key);
                syncUrl({ range: key, series, status, search, sort });
              }}
            >
              {key === "7d" ? "7 days" : key === "30d" ? "30 days" : "90 days"}
            </button>
          ))}
        </div>

        <div className="toolbar-meta">
          <span className="sample-tag">Sample workspace data</span>
          <button
            type="button"
            className="filter-pill"
            id="toggle-error-btn"
            aria-pressed={showError}
            onClick={() => setShowError((prev) => !prev)}
          >
            Test error state
          </button>
        </div>
      </div>

      {/* Recoverable Error State Banner */}
      <div
        className="error-banner"
        id="error-banner"
        role="alert"
        hidden={!showError}
      >
        <span>
          Could not sync latest edge telemetry from eu-west-1. Showing cached
          snapshot.
        </span>
        <button
          type="button"
          className="row-action-btn"
          id="retry-sync-btn"
          onClick={() => {
            setShowError(false);
            triggerRefresh();
          }}
        >
          Retry sync
        </button>
      </div>

      {/* Unified Frosted Glass Stat Strip */}
      <section className="glass-panel" aria-label="Key workspace metrics">
        <div className="stat-strip" id="stat-strip">
          <div className="stat-cell">
            <span className="stat-label">Active projects</span>
            <div className="stat-value-row">
              <span className="stat-value" id="metric-projects">
                {projects.length}
              </span>
              <span
                className="stat-qualifier is-positive"
                id="metric-projects-sub"
              >
                {liveCount} live now
              </span>
            </div>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Total deployments</span>
            <div className="stat-value-row">
              <span className="stat-value" id="metric-deploys">
                {formatNumber(data.deploys)}
              </span>
              <span
                className="stat-qualifier is-positive"
                id="metric-deploys-sub"
              >
                {data.deploysDelta}
              </span>
            </div>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Build success rate</span>
            <div className="stat-value-row">
              <span className="stat-value" id="metric-success">
                {data.successRate}
              </span>
              <span className="stat-qualifier" id="metric-success-sub">
                {data.failedLabel}
              </span>
            </div>
          </div>
          <div className="stat-cell">
            <span className="stat-label">Median build duration</span>
            <div className="stat-value-row">
              <span className="stat-value" id="metric-duration">
                {data.duration}
              </span>
              <span
                className="stat-qualifier is-positive"
                id="metric-duration-sub"
              >
                {data.durationDelta}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Analytical Row: Primary Time-Series Chart + Stacked Environment Allocation */}
      <section className="analytics-grid" aria-label="Deployment analytics">
        <article className="glass-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Deployment velocity</h2>
              <p className="panel-caption" id="chart-caption">
                {series === "deployments"
                  ? data.caption
                  : `Edge request volume (thousands) over ${range} (zero baseline)`}
              </p>
            </div>
            <div className="segmented" role="group" aria-label="Chart metric">
              <button
                type="button"
                className="seg-btn"
                data-series="deployments"
                aria-pressed={series === "deployments"}
                onClick={() => {
                  setSeries("deployments");
                  syncUrl({ range, series: "deployments", status, search, sort });
                }}
              >
                Deployments
              </button>
              <button
                type="button"
                className="seg-btn"
                data-series="requests"
                aria-pressed={series === "requests"}
                onClick={() => {
                  setSeries("requests");
                  syncUrl({ range, series: "requests", status, search, sort });
                }}
              >
                Edge requests (k)
              </button>
            </div>
          </div>

          <div className="panel-body">
            <VelocityChart range={range} series={series} />
          </div>
        </article>

        <article className="glass-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Pipeline allocation</h2>
              <p className="panel-caption">
                Share of builds by target environment
              </p>
            </div>
          </div>

          <div className="panel-body">
            <div className="allocation-block">
              <div
                className="stacked-bar"
                id="stacked-bar"
                aria-label="Environment distribution"
              >
                <div
                  className="stacked-seg seg-prod"
                  style={{ width: `${allocProd}%` }}
                  title={`Production: ${allocProd}%`}
                />
                <div
                  className="stacked-seg seg-prev"
                  style={{ width: `${allocPrev}%` }}
                  title={`Preview: ${allocPrev}%`}
                />
                <div
                  className="stacked-seg seg-stag"
                  style={{ width: `${allocStag}%` }}
                  title={`Staging: ${allocStag}%`}
                />
                <div
                  className="stacked-seg seg-queue"
                  style={{ width: `${allocQueue}%` }}
                  title={`Queued: ${allocQueue}%`}
                />
              </div>

              <div className="legend-row">
                <div className="legend-item">
                  <span className="legend-left">
                    <span className="swatch seg-prod" />
                    Production
                  </span>
                  <span className="legend-val" id="alloc-prod">
                    {allocProd}%
                  </span>
                </div>
                <div className="legend-item">
                  <span className="legend-left">
                    <span className="swatch seg-prev" />
                    Preview
                  </span>
                  <span className="legend-val" id="alloc-prev">
                    {allocPrev}%
                  </span>
                </div>
                <div className="legend-item">
                  <span className="legend-left">
                    <span className="swatch seg-stag" />
                    Staging
                  </span>
                  <span className="legend-val" id="alloc-stag">
                    {allocStag}%
                  </span>
                </div>
                <div className="legend-item">
                  <span className="legend-left">
                    <span className="swatch seg-queue" />
                    Queued
                  </span>
                  <span className="legend-val" id="alloc-queue">
                    {allocQueue}%
                  </span>
                </div>
              </div>
            </div>

            <ul
              className="feed-list"
              id="activity-feed"
              aria-label="Recent pipeline events"
            >
              {latestFeed.map((p) => (
                <li key={p.id} className="feed-item">
                  <div className="feed-main">
                    <p className="feed-title">{p.name}</p>
                    <p className="feed-sub">
                      {p.branch} · {p.commit} · {formatAge(p.updatedMins)}
                    </p>
                  </div>
                  <StatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          </div>
        </article>
      </section>

      {/* Signature Object: Interactive Projects & Deployments Ledger */}
      <section className="glass-panel" aria-labelledby="ledger-heading">
        <div className="panel-header">
          <div>
            <h2 id="ledger-heading" className="panel-title">
              Projects &amp; deployments
            </h2>
            <p className="panel-caption">
              Select any row to inspect build output, redeploy, or manage status
            </p>
          </div>
          <span className="stat-qualifier" id="ledger-count-label">
            {filteredProjects.length}{" "}
            {filteredProjects.length === 1 ? "project" : "projects"}
          </span>
        </div>

        <div className="table-toolbar">
          <div className="table-filters">
            <div className="search-field">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle
                  cx="9"
                  cy="9"
                  r="5.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M13.5 13.5L17 17"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                id="table-search"
                className="text-input"
                placeholder="Filter projects, branch…"
                aria-label="Filter projects"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  syncUrl({ range, series, status, search: val, sort });
                }}
              />
            </div>

            <div
              style={{
                display: "inline-flex",
                flexWrap: "wrap",
                gap: "0.4rem",
              }}
              role="group"
              aria-label="Filter by status"
            >
              {(
                [
                  ["all", "All"],
                  ["live", "Live"],
                  ["building", "Building"],
                  ["paused", "Paused"],
                  ["failed", "Failed"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="filter-pill"
                  data-status={key}
                  aria-pressed={status === key}
                  onClick={() => {
                    setStatus(key);
                    syncUrl({ range, series, status: key, search, sort });
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <select
            id="sort-select"
            className="select-input"
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => {
              const val = e.target.value as SortKey;
              setSort(val);
              syncUrl({ range, series, status, search, sort: val });
            }}
          >
            <option value="updated">Sort: Recently deployed</option>
            <option value="name">Sort: Project name (A to Z)</option>
            <option value="requests">Sort: Highest traffic</option>
            <option value="duration">Sort: Fastest build</option>
          </select>
        </div>

        <div className="table-scroll">
          <table className="ledger" id="projects-table">
            <thead>
              <tr>
                <th scope="col">Project</th>
                <th scope="col">Environment</th>
                <th scope="col">Status</th>
                <th scope="col">Branch &amp; commit</th>
                <th scope="col" className="num-right">
                  Build time
                </th>
                <th scope="col" className="num-right">
                  Requests (24h)
                </th>
                <th scope="col" className="num-right">
                  Updated
                </th>
                <th scope="col" className="num-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody id="ledger-body">
              {loading
                ? Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`skeleton-${idx}`}>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "140px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "78px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "68px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "112px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "44px", marginLeft: "auto" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "58px", marginLeft: "auto" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "52px", marginLeft: "auto" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "64px", marginLeft: "auto" }}
                        />
                      </td>
                    </tr>
                  ))
                : filteredProjects.map((p) => (
                    <tr
                      key={p.id}
                      data-id={p.id}
                      className={selectedId === p.id ? "is-selected" : ""}
                      tabIndex={0}
                      aria-label={`Inspect ${p.name}`}
                      onClick={() => handleOpenInspector(p.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenInspector(p.id);
                        }
                      }}
                    >
                      <td>
                        <div className="project-cell">
                          <span className="project-name">{p.name}</span>
                          <span className="project-domain">{p.domain}</span>
                        </div>
                      </td>
                      <td>{p.env}</td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td>
                        <span className="mono-val">{p.branch}</span>{" "}
                        <span style={{ color: "var(--ink-muted)" }}>
                          · {p.commit}
                        </span>
                      </td>
                      <td className="num-right">{p.duration}s</td>
                      <td className="num-right">
                        {formatNumber(p.requests)}
                      </td>
                      <td className="num-right">{formatAge(p.updatedMins)}</td>
                      <td className="num-right">
                        <button
                          type="button"
                          className="row-action-btn"
                          data-inspect={p.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenInspector(p.id);
                          }}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        <div
          className="empty-state"
          id="empty-state"
          hidden={loading || filteredProjects.length > 0}
        >
          <p className="empty-state-title">No matching projects</p>
          <p className="empty-state-desc">
            No projects match your current search or status filter. Clear
            filters or create a new project.
          </p>
          <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.35rem" }}>
            <button
              type="button"
              className="btn btn-glass"
              id="clear-filters-btn"
              onClick={() => {
                setSearch("");
                setStatus("all");
                syncUrl({ range, series, status: "all", search: "", sort });
              }}
            >
              Clear filters
            </button>
            <button
              type="button"
              className="btn btn-primary"
              id="empty-create-btn"
              onClick={openCreateDialog}
            >
              New Project
            </button>
          </div>
        </div>
      </section>

      <InspectorDrawer
        project={selectedProject}
        open={drawerOpen}
        onClose={handleCloseInspector}
        onRedeploy={redeployProject}
        onTogglePause={togglePauseProject}
        onDelete={deleteProject}
      />
    </>
  );
}
