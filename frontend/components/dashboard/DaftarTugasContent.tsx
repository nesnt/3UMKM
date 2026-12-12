"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { agentCodeToOfficeKey, getAgentDisplayName } from "@/lib/orchestrator";
import { createClient } from "@/lib/supabase";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { useDashboard } from "./DashboardContext";
import { useOrchestrator } from "./OrchestratorContext";
import { AgentAvatar } from "./katalog-agent/AgentAvatar";
import { CATALOG_AGENTS } from "./katalog-agent/agentCatalog";
import { TablePagination } from "./TablePagination";
import { TaskDetailDialog } from "./daftar-tugas/TaskDetailDialog";
import {
  formatTaskDateTime,
  getTaskStatusDisplay,
  isClarificationTask,
  isValidTaskUuid,
  TASK_ACTION_LABELS,
  TASK_STATUS_LABELS,
  type AgentTaskItem,
  type DbTaskStatus,
  type TaskFilterTab,
} from "./daftar-tugas/types";
import "./daftar-tugas/daftar-tugas.css";

const FILTER_TABS: ReadonlyArray<{ id: TaskFilterTab; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "awaiting_approval", label: "Menunggu Persetujuan" },
  { id: "active", label: "Sedang Dikerjakan" },
  { id: "completed", label: "Selesai" },
  { id: "failed", label: "Ditolak / Gagal" },
];

function mapStepStatusToDb(status: string): DbTaskStatus {
  switch (status) {
    case "awaiting_approval":
      return "awaiting_approval";
    case "working":
      return "in_progress";
    case "queued":
      return "queued";
    case "completed":
      return "completed";
    case "rejected":
      return "rejected";
    case "failed":
    case "needs_clarification":
      return "failed";
    default:
      return "queued";
  }
}

export function DaftarTugasContent() {
  const { business, authLoading, dataSyncTick } = useDashboard();
  const {
    catalogAgents,
    missions,
    pendingApprovals,
    decidingTaskId,
    wsConnected,
    decideApproval,
  } = useOrchestrator();

  const [dbTasks, setDbTasks] = useState<AgentTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<TaskFilterTab>("all");
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedTaskSnapshot, setSelectedTaskSnapshot] =
    useState<AgentTaskItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AgentTaskItem | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pollAttemptRef = useRef(0);
  const businessId = business?.id ?? null;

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

  const agentMetaById = useMemo(() => {
    const map = new Map<number, { code: string; name: string }>();
    for (const ag of catalogAgents) {
      map.set(ag.id, { code: ag.code, name: ag.name });
    }
    return map;
  }, [catalogAgents]);

  const catalogDefByOfficeKey = useMemo(() => {
    const map = new Map(CATALOG_AGENTS.map((def) => [def.id, def]));
    return map;
  }, []);

  const loadTasks = useCallback(async () => {
    if (!businessId) {
      setDbTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("agent_tasks")
        .select(
          "id, agent_id, title, action, status, requires_approval, payload, result_summary, error_message, created_at, started_at, completed_at, decided_at"
        )
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;

      const mapped: AgentTaskItem[] = (data ?? []).map((row) => {
        const meta = agentMetaById.get(row.agent_id);
        const agentCode = meta?.code ?? `agent_${row.agent_id}`;
        const agentName = meta?.name ?? getAgentDisplayName(agentCode);
        const officeKey = agentCodeToOfficeKey(agentCode);
        return {
          id: row.id,
          agentId: row.agent_id,
          agentCode,
          agentName,
          officeKey,
          title: row.title,
          action: row.action,
          status: row.status,
          requiresApproval: row.requires_approval,
          resultSummary: row.result_summary,
          errorMessage: row.error_message,
          payload:
            row.payload &&
            typeof row.payload === "object" &&
            !Array.isArray(row.payload)
              ? (row.payload as Record<string, unknown>)
              : null,
          createdAt: row.created_at,
          startedAt: row.started_at,
          completedAt: row.completed_at,
          decidedAt: row.decided_at,
          source: "supabase",
        };
      });

      setDbTasks(mapped);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar tugas dari database."
      );
    } finally {
      setLoading(false);
    }
  }, [agentMetaById, businessId]);

  useEffect(() => {
    if (authLoading) return;
    const frame = requestAnimationFrame(() => {
      void loadTasks();
    });
    return () => cancelAnimationFrame(frame);
  }, [authLoading, loadTasks, dataSyncTick]);

  const mergedTasks = useMemo(() => {
    const byId = new Map<string, AgentTaskItem>();
    for (const item of dbTasks) {
      byId.set(item.id, item);
    }

    // Merge live mission steps from Command Center if not yet in dbTasks
    for (const mission of missions) {
      const missionMs = new Date(mission.createdAt).getTime();
      for (const step of mission.steps) {
        const key = step.taskId || `${mission.id}_step_${step.stepNumber}`;
        const mappedStatus = mapStepStatusToDb(step.status);
        const existing = byId.get(key);
        if (existing) {
          const isExistingFinal =
            existing.status === "completed" ||
            existing.status === "rejected" ||
            existing.status === "failed";
          if (
            !isExistingFinal &&
            existing.status !== mappedStatus &&
            (mappedStatus === "in_progress" ||
              mappedStatus === "awaiting_approval" ||
              mappedStatus === "completed" ||
              mappedStatus === "rejected" ||
              mappedStatus === "failed")
          ) {
            byId.set(key, {
              ...existing,
              status: mappedStatus,
              resultSummary: step.summary || existing.resultSummary,
            });
          }
          continue;
        }

        // Hindari duplikasi kartu sementara (cmd_..._step_N) jika tugas untuk agen & waktu yang sama sudah masuk DB
        if (!step.taskId) {
          const hasDbMatch = dbTasks.some((t) => {
            if (t.agentCode !== step.agentCode) return false;
            const dbMs = new Date(t.createdAt).getTime();
            return Math.abs(dbMs - missionMs) <= 120_000;
          });
          if (hasDbMatch) continue;
        }

        const stepPayload: Record<string, unknown> | null =
          step.status === "needs_clarification"
            ? { ...(step.data ?? {}), needs_clarification: true }
            : (step.data ?? null);

        byId.set(key, {
          id: key,
          agentId: null,
          agentCode: step.agentCode,
          agentName: step.agentName || getAgentDisplayName(step.agentCode),
          officeKey: step.officeKey || agentCodeToOfficeKey(step.agentCode),
          title: step.taskTitle || step.instruction,
          action: "other",
          status: mappedStatus,
          requiresApproval: step.requiresApproval,
          resultSummary: step.summary || step.instruction,
          errorMessage: null,
          payload: stepPayload,
          createdAt: mission.createdAt,
          startedAt: mission.createdAt,
          completedAt:
            mappedStatus === "completed" ? mission.createdAt : null,
          decidedAt: null,
          source: "live",
        });
      }
    }

    // Ensure pendingApprovals are always surfaced at top if missing from DB snapshot
    for (const pending of pendingApprovals) {
      if (byId.has(pending.task_id)) continue;
      byId.set(pending.task_id, {
        id: pending.task_id,
        agentId: null,
        agentCode: pending.agent_code,
        agentName:
          pending.agent_name || getAgentDisplayName(pending.agent_code),
        officeKey: agentCodeToOfficeKey(pending.agent_code),
        title: pending.summary,
        action: "other",
        status: "awaiting_approval",
        requiresApproval: true,
        resultSummary: pending.summary,
        errorMessage: null,
        payload: pending.draft ?? null,
        createdAt: new Date().toISOString(),
        startedAt: null,
        completedAt: null,
        decidedAt: null,
        source: "live",
      });
    }

    return Array.from(byId.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [dbTasks, missions, pendingApprovals]);

  const unsyncedLiveKey = useMemo(
    () =>
      mergedTasks
        .filter(
          (t) =>
            t.source === "live" &&
            !isValidTaskUuid(t.id) &&
            (t.status === "awaiting_approval" ||
              t.status === "in_progress" ||
              t.status === "queued")
        )
        .map((t) => t.id)
        .sort()
        .join("|"),
    [mergedTasks]
  );

  useEffect(() => {
    pollAttemptRef.current = 0;
  }, [unsyncedLiveKey, wsConnected]);

  useEffect(() => {
    if (authLoading || !businessId || !unsyncedLiveKey || errorMsg) return;
    const timer = setInterval(() => {
      if (pollAttemptRef.current >= 6) {
        clearInterval(timer);
        return;
      }
      pollAttemptRef.current += 1;
      void loadTasks();
    }, 3500);
    return () => clearInterval(timer);
  }, [authLoading, businessId, unsyncedLiveKey, errorMsg, wsConnected, loadTasks]);

  const counts = useMemo(() => {
    const res = {
      all: mergedTasks.length,
      awaiting_approval: 0,
      active: 0,
      completed: 0,
      failed: 0,
    };
    for (const t of mergedTasks) {
      const clarification = isClarificationTask(t);
      if (t.status === "awaiting_approval") res.awaiting_approval += 1;
      else if (t.status === "in_progress" || t.status === "queued")
        res.active += 1;
      else if (
        clarification ||
        t.status === "rejected" ||
        t.status === "failed"
      )
        res.failed += 1;
      else if (t.status === "completed") res.completed += 1;
    }
    return res;
  }, [mergedTasks]);

  const agentOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const ag of catalogAgents) {
      map.set(ag.code, ag.name);
    }
    for (const t of mergedTasks) {
      if (!map.has(t.agentCode)) {
        map.set(t.agentCode, t.agentName);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [catalogAgents, mergedTasks]);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredTasks = useMemo(() => {
    return mergedTasks.filter((t) => {
      const clarification = isClarificationTask(t);
      if (tab === "awaiting_approval" && t.status !== "awaiting_approval")
        return false;
      if (
        tab === "active" &&
        t.status !== "in_progress" &&
        t.status !== "queued"
      )
        return false;
      if (tab === "completed" && (clarification || t.status !== "completed"))
        return false;
      if (
        tab === "failed" &&
        !clarification &&
        t.status !== "rejected" &&
        t.status !== "failed"
      )
        return false;

      if (agentFilter !== "all" && t.agentCode !== agentFilter) return false;

      if (normalizedSearch) {
        const statusDisplay = getTaskStatusDisplay(t);
        const haystack = [
          t.title,
          t.agentName,
          t.resultSummary ?? "",
          TASK_ACTION_LABELS[t.action],
          TASK_STATUS_LABELS[t.status],
          statusDisplay.label,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [agentFilter, mergedTasks, normalizedSearch, tab]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTasks.slice(start, start + pageSize);
  }, [filteredTasks, pageSize, safePage]);

  const resolvedSelectedTaskId = useMemo(() => {
    if (!selectedTaskId) return null;
    if (!isValidTaskUuid(selectedTaskId)) {
      for (const mission of missions) {
        for (const step of mission.steps) {
          if (
            `${mission.id}_step_${step.stepNumber}` === selectedTaskId &&
            step.taskId &&
            isValidTaskUuid(step.taskId)
          ) {
            return step.taskId;
          }
        }
      }
    }
    return selectedTaskId;
  }, [missions, selectedTaskId]);

  const selectedTask = useMemo(() => {
    if (!resolvedSelectedTaskId) return null;
    return (
      mergedTasks.find((t) => t.id === resolvedSelectedTaskId) ??
      selectedTaskSnapshot
    );
  }, [mergedTasks, resolvedSelectedTaskId, selectedTaskSnapshot]);

  const selectedAgentDef = useMemo(() => {
    if (!selectedTask?.officeKey) return null;
    return catalogDefByOfficeKey.get(selectedTask.officeKey) ?? null;
  }, [catalogDefByOfficeKey, selectedTask]);

  const handleDecide = useCallback(
    async (taskId: string, decision: "approve" | "reject", note?: string) => {
      if (!isValidTaskUuid(taskId)) return;
      await decideApproval(taskId, decision, note);
    },
    [decideApproval]
  );

  const {
    onBackdropMouseDown: onRejectBackdropMouseDown,
    onBackdropClick: onRejectBackdropClick,
  } = useBackdropClose(
    () => {
      setRejectTarget(null);
      setRejectNote("");
    },
    Boolean(rejectTarget) && decidingTaskId !== rejectTarget?.id
  );

  return (
    <div className="dt-root">
      <div className="dt-kpi-grid">
        <div
          className={`glass-panel dt-kpi-card${counts.awaiting_approval > 0 ? " is-highlight" : ""}`}
        >
          <span className="dt-kpi-label">Menunggu Persetujuan</span>
          <strong className="dt-kpi-value">{counts.awaiting_approval}</strong>
          <span className="dt-kpi-sub">Perlu konfirmasi pemilik usaha</span>
        </div>

        <div className="glass-panel dt-kpi-card">
          <span className="dt-kpi-label">Sedang Dikerjakan</span>
          <strong className="dt-kpi-value">{counts.active}</strong>
          <span className="dt-kpi-sub">Aktif & dalam antrean agent</span>
        </div>

        <div className="glass-panel dt-kpi-card">
          <span className="dt-kpi-label">Selesai</span>
          <strong className="dt-kpi-value">{counts.completed}</strong>
          <span className="dt-kpi-sub">Berhasil dieksekusi oleh tim AI</span>
        </div>

        <div className="glass-panel dt-kpi-card">
          <span className="dt-kpi-label">Ditolak / Gagal</span>
          <strong className="dt-kpi-value">{counts.failed}</strong>
          <span className="dt-kpi-sub">Dibatalkan atau terkendala</span>
        </div>
      </div>

      <div className="glass-panel dt-toolbar">
        <div className="dt-toolbar-top">
          <div className="dt-search-field">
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
              className="dt-search-input"
              placeholder="Cari tugas atau nama agent..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Cari tugas atau nama agent"
            />
            <kbd className="dt-search-kbd">/</kbd>
          </div>

          <div className="dt-toolbar-right">
            <select
              className="dt-agent-select"
              value={agentFilter}
              onChange={(e) => {
                setAgentFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter berdasarkan agent"
            >
              <option value="all">Semua Agent</option>
              {agentOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dt-filter-row" role="group" aria-label="Filter status tugas">
          {FILTER_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="dt-filter-pill"
              aria-pressed={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setPage(1);
              }}
            >
              <span>{item.label}</span>
              <span className="dt-pill-count">{counts[item.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="glass-panel dt-empty-state">
          <h2>Gagal memuat daftar tugas</h2>
          <p>{errorMsg}</p>
          <button
            type="button"
            className="btn btn-glass"
            onClick={() => void loadTasks()}
          >
            Coba Lagi
          </button>
        </div>
      )}

      {!errorMsg && loading && mergedTasks.length === 0 ? (
        <div className="glass-panel dt-empty-state">
          <h2>Memuat daftar tugas...</h2>
          <p>Mengambil riwayat dan antrean tugas tim agent AI.</p>
        </div>
      ) : !errorMsg && filteredTasks.length === 0 ? (
        <div className="glass-panel dt-empty-state">
          <h2>
            {mergedTasks.length === 0
              ? "Belum ada tugas yang dijalankan"
              : "Tidak ada tugas yang cocok dengan filter"}
          </h2>
          <p>
            {mergedTasks.length === 0
              ? "Berikan perintah pertama ke Manager melalui Command Center agar para agent mulai bekerja dan tercatat di sini."
              : "Coba ubah filter status, pilihan agent, atau kata kunci pencarian."}
          </p>
          {mergedTasks.length === 0 ? (
            <Link href="/dashboard/command-center" className="btn btn-primary">
              Buka Command Center
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-glass"
              onClick={() => {
                setTab("all");
                setAgentFilter("all");
                setSearch("");
                setPage(1);
              }}
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <>
          <ul className="dt-task-list">
            {paginatedTasks.map((task) => {
              const def = task.officeKey
                ? catalogDefByOfficeKey.get(task.officeKey)
                : null;
              const colors: [string, string] = def?.warna ?? [
                "#3b82f6",
                "#1e3a8a",
              ];
              const isDeciding = decidingTaskId === task.id;
              const isAwaiting = task.status === "awaiting_approval";
              const canDecide = isAwaiting && isValidTaskUuid(task.id);
              const statusDisplay = getTaskStatusDisplay(task);

              return (
                <li
                  key={task.id}
                  className={`glass-panel dt-task-card${isAwaiting ? " is-awaiting" : ""}`}
                  style={
                    {
                      "--c1": colors[0],
                      "--c2": colors[1],
                    } as React.CSSProperties
                  }
                >
                  <div className="dt-card-top">
                    <div className="dt-card-agent">
                      <div className="dt-task-avatar">
                        {def && (
                          <AgentAvatar spec={def.avatar} agentId={def.id} />
                        )}
                      </div>
                      <div className="dt-card-agent-info">
                        <span className="dt-agent-tag">{task.agentName}</span>
                        <span className="dt-action-tag">
                          {TASK_ACTION_LABELS[task.action]}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`dt-status-badge ${statusDisplay.className}`}
                    >
                      {statusDisplay.label}
                    </span>
                  </div>

                  <div className="dt-card-content">
                    <h3 className="dt-task-title">{task.title}</h3>
                    {task.resultSummary && (
                      <p className="dt-task-summary">{task.resultSummary}</p>
                    )}
                    {task.errorMessage && (
                      <p className="dt-task-error">{task.errorMessage}</p>
                    )}
                  </div>

                  <div className="dt-card-footer">
                    <span className="dt-time-tag">
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      {formatTaskDateTime(task.createdAt)}
                    </span>

                    <div className="dt-task-actions">
                      {isAwaiting && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={isDeciding || !canDecide}
                            onClick={() => void handleDecide(task.id, "approve")}
                          >
                            {isDeciding
                              ? "Memproses..."
                              : canDecide
                                ? "Setujui"
                                : "Sinkronisasi..."}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={isDeciding || !canDecide}
                            onClick={() => {
                              setRejectNote("");
                              setRejectTarget(task);
                            }}
                          >
                            Tolak
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="btn btn-glass"
                        onClick={() => {
                          setSelectedTaskId(task.id);
                          setSelectedTaskSnapshot(task);
                        }}
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <TablePagination
            totalItems={filteredTasks.length}
            page={safePage}
            pageSize={pageSize}
            itemLabel="tugas"
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </>
      )}

      {rejectTarget && (
        <div
          className="dt-reject-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dt-reject-modal-title"
          onMouseDown={onRejectBackdropMouseDown}
          onClick={onRejectBackdropClick}
        >
          <div className="glass-panel dt-reject-modal">
            <h2 id="dt-reject-modal-title" className="dt-reject-title">
              Tolak Draf Tugas?
            </h2>
            <p className="dt-reject-subtitle">{rejectTarget.title}</p>
            <div className="dt-reject-box">
              <label htmlFor="dt-card-reject-note" className="dt-reject-label">
                Alasan penolakan (opsional)
              </label>
              <textarea
                id="dt-card-reject-note"
                className="dt-reject-textarea"
                rows={3}
                placeholder="Misal: Nominal belum sesuai struk atau stok tidak jadi diubah."
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                disabled={decidingTaskId === rejectTarget.id}
              />
            </div>
            <div className="dt-dialog-actions">
              <button
                type="button"
                className="btn btn-danger"
                disabled={decidingTaskId === rejectTarget.id}
                onClick={async () => {
                  const targetId = rejectTarget.id;
                  const note = rejectNote.trim() || undefined;
                  setRejectTarget(null);
                  setRejectNote("");
                  await handleDecide(targetId, "reject", note);
                }}
              >
                {decidingTaskId === rejectTarget.id
                  ? "Memproses..."
                  : "Konfirmasi Tolak"}
              </button>
              <button
                type="button"
                className="btn btn-glass"
                disabled={decidingTaskId === rejectTarget.id}
                onClick={() => {
                  setRejectTarget(null);
                  setRejectNote("");
                }}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      <TaskDetailDialog
        task={selectedTask}
        agentDef={selectedAgentDef}
        deciding={selectedTask !== null && decidingTaskId === selectedTask.id}
        onClose={() => {
          setSelectedTaskId(null);
          setSelectedTaskSnapshot(null);
        }}
        onDecide={(taskId, decision, note) =>
          void handleDecide(taskId, decision, note)
        }
      />
    </div>
  );
}
