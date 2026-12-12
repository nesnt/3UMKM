"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  agentCodeToOfficeKey,
  checkOrchestratorHealth,
  decideOrchestratorTask,
  fetchBusinessOrchestratorContext,
  getAgentDisplayName,
  getOrchestratorAccessToken,
  getOrchestratorWsUrl,
  ORCHESTRATOR_BASE_URL,
  resetOrchestratorAgentsIdle,
  sendOrchestrateCommand,
  toggleBusinessAgent,
  type CatalogAgentMeta,
  type ClarificationFormPayload,
  type DbAgentState,
  type Event3DPayload,
  type MissionRunItem,
  type MissionStepView,
  type OfficeAgentOverride,
  type PendingApprovalItem,
} from "@/lib/orchestrator";
import { createClient } from "@/lib/supabase";
import { useDashboard } from "./DashboardContext";

interface DbLiveRow {
  agent_id: number;
  state: DbAgentState;
  status_text: string | null;
  current_task_id: string | null;
}

export interface ChatSessionSummary {
  id: string;
  title: string;
  channel: "web" | "whatsapp";
  createdAt: string;
  messageCount: number;
  turns: MissionRunItem[];
}

export interface PendingBlockedCommand {
  missionId: string;
  sessionId: string | null;
  command: string;
  requiredCodes: string[];
  label: string;
}

interface OrchestratorContextValue {
  backendOnline: boolean | null;
  wsConnected: boolean;
  initialLoading: boolean;
  isRunning: boolean;
  decidingTaskId: string | null;
  errorMessage: string | null;
  catalogAgents: CatalogAgentMeta[];
  problemCodes: string[];
  setProblemCodes: (codes: string[]) => void;
  workHours: { start: string; end: string };
  setWorkHours: (hours: { start: string; end: string }) => void;
  activeAgentCount: number;
  pendingTaskCount: number;
  pendingApprovals: PendingApprovalItem[];
  missions: MissionRunItem[];
  selectedMissionId: string | null;
  eventFeed: Event3DPayload[];
  officeOverrides: Record<string, OfficeAgentOverride>;
  liveAgentKeys: string[];
  waitingByOfficeKey: Record<string, string[]>;
  orchestratorUrl: string;
  chatSessions: ChatSessionSummary[];
  activeSessionId: string | null;
  selectChatSession: (sessionId: string) => void;
  clarificationPrompt: {
    missionId: string;
    form: ClarificationFormPayload;
  } | null;
  openClarificationModal: (
    missionId: string,
    form: ClarificationFormPayload
  ) => void;
  closeClarificationModal: () => void;
  markClarificationSubmitted: (missionId: string) => void;
  selectMission: (id: string) => void;
  submitCommand: (command: string) => Promise<MissionRunItem | null>;
  pendingBlockedCommand: PendingBlockedCommand | null;
  activateAgentsAndResume: () => Promise<void>;
  dismissPendingBlockedCommand: () => void;
  refreshProblemCodes: () => Promise<void>;
  toggleAgentActive: (
    backendCode: string,
    nextActive: boolean
  ) => Promise<boolean>;
  decideApproval: (
    taskId: string,
    decision: "approve" | "reject",
    note?: string
  ) => Promise<void>;
  resetAgentsToIdle: () => Promise<void>;
  clearMissionHistory: () => void;
  retryConnection: () => Promise<void>;
}

const OrchestratorContext = createContext<OrchestratorContextValue | null>(
  null
);

function getStorageKey(businessId: string): string {
  return `umkm_missions_v1_${businessId}`;
}

function humanizeSystemError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("be_orchestrator")
  ) {
    return "Koneksi ke asisten AI sedang terganggu. Silakan periksa internet Anda dan coba lagi sebentar.";
  }
  if (
    lower.includes("timeout") ||
    lower.includes("timed out") ||
    lower.includes("aborterror") ||
    lower.includes("deadline")
  ) {
    return "Asisten AI butuh waktu lebih lama dari biasanya. Silakan coba kirim ulang pesan Anda.";
  }
  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit")
  ) {
    return "Asisten AI sedang menerima banyak permintaan. Mohon tunggu sebentar lalu coba lagi.";
  }
  if (
    lower.includes("http 5") ||
    lower.includes("internal server error") ||
    lower.includes("unexpected token") ||
    lower.includes("syntaxerror") ||
    lower.includes("typeerror") ||
    lower.includes("traceback") ||
    lower.includes("exception")
  ) {
    return "Maaf, terjadi kendala sementara saat memproses pesan Anda. Silakan coba lagi.";
  }
  return rawMessage;
}

export function OrchestratorProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    business,
    refreshWorkspace,
    refreshStockCount,
    bumpDataSync,
    showToast,
  } = useDashboard();
  const businessId = business?.id ?? null;

  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [hydratedBizId, setHydratedBizId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [decidingTaskId, setDecidingTaskId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clarificationPrompt, setClarificationPrompt] = useState<{
    missionId: string;
    form: ClarificationFormPayload;
  } | null>(null);

  const openClarificationModal = useCallback(
    (missionId: string, form: ClarificationFormPayload) => {
      setClarificationPrompt({ missionId, form });
    },
    []
  );

  const closeClarificationModal = useCallback(() => {
    setClarificationPrompt(null);
  }, []);

  const [catalogAgents, setCatalogAgents] = useState<CatalogAgentMeta[]>([]);
  const [problemCodes, setProblemCodes] = useState<string[]>([]);
  const [workHours, setWorkHours] = useState<{ start: string; end: string }>({
    start: "08:00",
    end: "17:00",
  });
  const [dbLiveMap, setDbLiveMap] = useState<Record<number, DbLiveRow>>({});
  const [pendingApprovals, setPendingApprovals] = useState<
    PendingApprovalItem[]
  >([]);
  const [pendingTaskTotalCount, setPendingTaskTotalCount] = useState<number>(0);
  const [missions, setMissions] = useState<MissionRunItem[]>([]);
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(
    null
  );
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [chatSessions, setChatSessions] = useState<ChatSessionSummary[]>([]);
  const [eventFeed, setEventFeed] = useState<Event3DPayload[]>([]);
  const [transientOverrides, setTransientOverrides] = useState<
    Record<string, OfficeAgentOverride>
  >({});
  const [reconnectTick, setReconnectTick] = useState(0);
  const [pendingBlockedCommand, setPendingBlockedCommand] =
    useState<PendingBlockedCommand | null>(null);
  const autoResumingBlockedIdRef = useRef<string | null>(null);

  const agentIdToCodeRef = useRef<Map<number, { code: string; name: string }>>(
    new Map()
  );
  const activeLocalMissionIdRef = useRef<string | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const realtimeTaskSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const lastLocalDecisionAtRef = useRef<number>(0);

  const persistMissions = useCallback(
    (bizId: string | null, next: MissionRunItem[]) => {
      if (!bizId || typeof window === "undefined") return;
      try {
        window.sessionStorage.setItem(
          getStorageKey(bizId),
          JSON.stringify(next.slice(0, 25))
        );
      } catch {
        // Ignore sessionStorage quota issues
      }
    },
    []
  );

  const updateMissions = useCallback(
    (updater: (prev: MissionRunItem[]) => MissionRunItem[]) => {
      setMissions((prev) => {
        const next = updater(prev);
        persistMissions(businessId, next);
        return next;
      });
    },
    [businessId, persistMissions]
  );

  const markClarificationSubmitted = useCallback(
    (missionId: string) => {
      updateMissions((prev) =>
        prev.map((m) =>
          m.id === missionId ? { ...m, clarificationSubmitted: true } : m
        )
      );
    },
    [updateMissions]
  );

  const loadPendingTasksFromSupabase = useCallback(
    async (targetBusinessId: string) => {
      const supabase = createClient();
      const { data: tasks, count } = await supabase
        .from("agent_tasks")
        .select("id, agent_id, title, result_summary, payload, status", {
          count: "exact",
        })
        .eq("business_id", targetBusinessId)
        .eq("status", "awaiting_approval")
        .order("created_at", { ascending: false })
        .limit(50);

      if (!tasks) return;
      const mapped: PendingApprovalItem[] = tasks.map((row) => {
        const meta = agentIdToCodeRef.current.get(row.agent_id);
        return {
          task_id: row.id,
          agent_code: meta?.code ?? `agent_${row.agent_id}`,
          agent_name: meta?.name ?? `Agen #${row.agent_id}`,
          summary: row.result_summary || row.title,
          draft:
            row.payload && typeof row.payload === "object"
              ? (row.payload as Record<string, unknown>)
              : undefined,
        };
      });
      setPendingApprovals(mapped);
      setPendingTaskTotalCount(
        typeof count === "number" ? count : mapped.length
      );
    },
    []
  );

  const refreshProblemCodesForBusiness = useCallback(
    async (targetBusinessId: string) => {
      const supabase = createClient();
      const [bizProblemsRes, problemOptionsRes] = await Promise.all([
        supabase
          .from("business_problems")
          .select("problem_id")
          .eq("business_id", targetBusinessId),
        supabase.from("problem_options").select("id, code"),
      ]);
      if (bizProblemsRes.error || problemOptionsRes.error) return;
      const problemOptionCodeById = new Map<number, string>(
        (problemOptionsRes.data ?? []).map((p) => [p.id, p.code])
      );
      const resolvedProblemCodes = (bizProblemsRes.data ?? [])
        .map((row) => problemOptionCodeById.get(row.problem_id))
        .filter((code): code is string => Boolean(code));
      setProblemCodes(resolvedProblemCodes);
    },
    []
  );

  const refreshProblemCodes = useCallback(async () => {
    if (!businessId) return;
    await refreshProblemCodesForBusiness(businessId);
  }, [businessId, refreshProblemCodesForBusiness]);

  const hydrateInitialState = useCallback(
    async (targetBusinessId: string) => {
      const supabase = createClient();

      // Restore cached missions for this business in current tab session
      let restoredFromSession = false;
      if (typeof window !== "undefined") {
        try {
          const cached = window.sessionStorage.getItem(
            getStorageKey(targetBusinessId)
          );
          if (cached) {
            const parsed = JSON.parse(cached) as MissionRunItem[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              restoredFromSession = true;
              setMissions(parsed);
              setSelectedMissionId(parsed[0]!.id);
              const latestSession = parsed.find((m) => m.sessionId)?.sessionId;
              setSessionId(latestSession ?? null);
            }
          }
        } catch {
          // Ignore malformed cache
        }
      }
      if (!restoredFromSession) {
        setMissions([]);
        setSelectedMissionId(null);
        setSessionId(null);
      }

      try {
        // 1. Check backend health & context first (also auto-seeds business_agents for new businesses)
        const healthPromise = checkOrchestratorHealth()
          .then(() => true)
          .catch(() => false);

        const [
          isHealthy,
          agentsRes,
          baRes,
          liveRes,
          recentSessionsRes,
          bizProblemsRes,
          problemOptionsRes,
          prefsRes,
        ] = await Promise.all([
          healthPromise,
          supabase
            .from("agents")
            .select(
              "id, code, name, description, room_node, character_color, is_available, sort_order"
            )
            .order("sort_order"),
          supabase
            .from("business_agents")
            .select("agent_id, is_active")
            .eq("business_id", targetBusinessId),
          supabase
            .from("agent_live_status")
            .select("agent_id, state, status_text, current_task_id")
            .eq("business_id", targetBusinessId),
          supabase
            .from("chat_sessions")
            .select(
              "id, title, channel, created_at, chat_messages(id, role, content, created_at)"
            )
            .eq("business_id", targetBusinessId)
            .gte(
              "created_at",
              new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
            )
            .order("created_at", { ascending: false })
            .limit(30),
          supabase
            .from("business_problems")
            .select("problem_id")
            .eq("business_id", targetBusinessId),
          supabase.from("problem_options").select("id, code"),
          supabase
            .from("agent_preferences")
            .select("work_start, work_end")
            .eq("business_id", targetBusinessId)
            .maybeSingle<{ work_start: string; work_end: string }>(),
        ]);

        if (prefsRes.data) {
          setWorkHours({
            start: prefsRes.data.work_start ? prefsRes.data.work_start.slice(0, 5) : "08:00",
            end: prefsRes.data.work_end ? prefsRes.data.work_end.slice(0, 5) : "17:00",
          });
        }

        const problemOptionCodeById = new Map<number, string>(
          (problemOptionsRes.data ?? []).map((p) => [p.id, p.code])
        );
        const resolvedProblemCodes = (bizProblemsRes.data ?? [])
          .map((row) => problemOptionCodeById.get(row.problem_id))
          .filter((code): code is string => Boolean(code));
        setProblemCodes(resolvedProblemCodes);

        setBackendOnline(isHealthy);

        let resolvedCatalog: CatalogAgentMeta[] = [];
        if (isHealthy) {
          try {
            const ctx = await fetchBusinessOrchestratorContext(targetBusinessId);
            resolvedCatalog = ctx.agents;
          } catch {
            // Fall back to direct Supabase rows below
          }
        }

        if (resolvedCatalog.length === 0 && agentsRes.data) {
          const activeMap = new Map(
            (baRes.data ?? []).map((r) => [r.agent_id, r.is_active])
          );
          const liveLookup = new Map(
            (liveRes.data ?? []).map((r) => [r.agent_id, r])
          );
          const hasAnyBa = (baRes.data ?? []).length > 0;

          resolvedCatalog = agentsRes.data.map((ag) => {
            const lv = liveLookup.get(ag.id);
            return {
              id: ag.id,
              code: ag.code,
              name: ag.name,
              description: ag.description,
              room_node: ag.room_node,
              character_color: ag.character_color,
              is_available: ag.is_available,
              is_active: hasAnyBa ? Boolean(activeMap.get(ag.id)) : ag.is_available,
              live_state: (lv?.state as DbAgentState | undefined) ?? "idle",
              status_text: lv?.status_text ?? null,
              current_task_id: lv?.current_task_id ?? null,
            };
          });
        }

        const idMap = new Map<number, { code: string; name: string }>();
        const nextLiveMap: Record<number, DbLiveRow> = {};
        for (const item of resolvedCatalog) {
          idMap.set(item.id, { code: item.code, name: item.name });
          nextLiveMap[item.id] = {
            agent_id: item.id,
            state: item.live_state,
            status_text: item.status_text,
            current_task_id: item.current_task_id,
          };
        }
        for (const lv of liveRes.data ?? []) {
          nextLiveMap[lv.agent_id] = {
            agent_id: lv.agent_id,
            state: lv.state as DbAgentState,
            status_text: lv.status_text,
            current_task_id: lv.current_task_id,
          };
        }

        agentIdToCodeRef.current = idMap;
        setCatalogAgents(resolvedCatalog);
        setDbLiveMap(nextLiveMap);

        await loadPendingTasksFromSupabase(targetBusinessId);

        // Build 4-day chat session history & hydrate if sessionStorage was empty
        if (recentSessionsRes.data && recentSessionsRes.data.length > 0) {
          const builtSessions: ChatSessionSummary[] = [];
          const turnsNewestFirst: MissionRunItem[] = [];
          for (const sess of recentSessionsRes.data ?? []) {
            const msgs = Array.isArray(sess.chat_messages)
              ? [...sess.chat_messages].sort((a, b) =>
                  String(a.created_at).localeCompare(String(b.created_at))
                )
              : [];
            const sessTurns: MissionRunItem[] = [];
            for (let i = 0; i < msgs.length; i++) {
              const m = msgs[i]!;
              if (m.role !== "user") continue;
              let replyContent = "";
              for (let j = i + 1; j < msgs.length; j++) {
                if (msgs[j]!.role === "user") break;
                if (msgs[j]!.role === "assistant") {
                  replyContent = msgs[j]!.content;
                }
              }
              sessTurns.push({
                id: `msg_${m.id}`,
                runId: null,
                sessionId: sess.id,
                command: m.content,
                createdAt: m.created_at || sess.created_at,
                status: replyContent ? "completed" : "failed",
                goalSummary: sess.title || "",
                finalReply: replyContent,
                errorMessage: replyContent
                  ? null
                  : "Balasan untuk pesan ini belum tersimpan.",
                steps: [],
                pendingApprovals: [],
              });
            }
            const reversedTurns = [...sessTurns].reverse();
            if (reversedTurns.length > 0) {
              const ch = sess.channel === "whatsapp" ? "whatsapp" : "web";
              builtSessions.push({
                id: sess.id,
                title: sess.title || sessTurns[0]?.command || "Percakapan",
                channel: ch,
                createdAt: sess.created_at,
                messageCount: msgs.length,
                turns: reversedTurns,
              });
              if (ch === "web") {
                turnsNewestFirst.push(...reversedTurns);
              }
            }
          }
          setChatSessions(builtSessions);

          setMissions((prev) => {
            if (prev.length > 0) return prev;
            const latestWebSess = builtSessions.find((s) => s.channel === "web");
            if (latestWebSess?.id) {
              setSessionId((cur) => cur ?? latestWebSess.id);
            }
            if (turnsNewestFirst.length > 0) {
              setSelectedMissionId((cur) => cur ?? turnsNewestFirst[0]!.id);
            }
            return turnsNewestFirst.slice(0, 25);
          });
        } else {
          setChatSessions([]);
        }
      } finally {
        setHydratedBizId(targetBusinessId);
      }
    },
    [loadPendingTasksFromSupabase]
  );

  // Hydrate & subscribe to Supabase Realtime when businessId changes
  useEffect(() => {
    if (!businessId) {
      return;
    }

    let cancelled = false;
    const runHydrate = async () => {
      await Promise.resolve();
      if (!cancelled) {
        await hydrateInitialState(businessId);
      }
    };
    void runHydrate();

    const supabase = createClient();
    const channel = supabase
      .channel(`orchestrator_sync_${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_live_status",
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          const row = payload.new as Partial<DbLiveRow> | undefined;
          if (!row || typeof row.agent_id !== "number") return;
          setDbLiveMap((prev) => ({
            ...prev,
            [row.agent_id!]: {
              agent_id: row.agent_id!,
              state: (row.state as DbAgentState) ?? "idle",
              status_text: row.status_text ?? null,
              current_task_id: row.current_task_id ?? null,
            },
          }));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "business_agents",
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          const row = payload.new as
            | { agent_id?: number; is_active?: boolean }
            | undefined;
          if (
            row &&
            typeof row.agent_id === "number" &&
            typeof row.is_active === "boolean"
          ) {
            setCatalogAgents((prev) =>
              prev.map((a) =>
                a.id === row.agent_id ? { ...a, is_active: row.is_active! } : a
              )
            );
            return;
          }
          void (async () => {
            const { data } = await supabase
              .from("business_agents")
              .select("agent_id, is_active")
              .eq("business_id", businessId);
            if (!data) return;
            const map = new Map(data.map((r) => [r.agent_id, r.is_active]));
            setCatalogAgents((prev) =>
              prev.map((a) => ({
                ...a,
                is_active: map.has(a.id) ? Boolean(map.get(a.id)) : false,
              }))
            );
          })();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "business_problems",
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          void refreshProblemCodesForBusiness(businessId);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_tasks",
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          // Hindari fetch ganda segera setelah aksi decideApproval lokal selesai
          if (Date.now() - lastLocalDecisionAtRef.current < 450) {
            return;
          }
          if (realtimeTaskSyncTimerRef.current) {
            clearTimeout(realtimeTaskSyncTimerRef.current);
          }
          realtimeTaskSyncTimerRef.current = setTimeout(() => {
            realtimeTaskSyncTimerRef.current = null;
            void loadPendingTasksFromSupabase(businessId);
            bumpDataSync();
          }, 150);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      if (realtimeTaskSyncTimerRef.current) {
        clearTimeout(realtimeTaskSyncTimerRef.current);
        realtimeTaskSyncTimerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [
    businessId,
    bumpDataSync,
    hydrateInitialState,
    loadPendingTasksFromSupabase,
    refreshProblemCodesForBusiness,
  ]);

  // Handle incoming 3D WebSocket choreography events
  const handleWsEvent = useCallback(
    (evt: Event3DPayload) => {
      if (evt.type === "connection.ready") {
        setBackendOnline(true);
        return;
      }

      setEventFeed((prev) => [evt, ...prev].slice(0, 40));

      if (evt.type === "run.started") {
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        const rawPayload = evt.payload ?? {};
        const goalSummary =
          typeof rawPayload.goal_summary === "string"
            ? rawPayload.goal_summary
            : evt.message;
        const rawSteps = Array.isArray(rawPayload.steps)
          ? (rawPayload.steps as Array<Record<string, unknown>>)
          : [];

        const plannedSteps: MissionStepView[] = rawSteps.map((st, index) => {
          const code = String(st.agent_code ?? "");
          const officeKey = agentCodeToOfficeKey(code) ?? code;
          return {
            stepNumber: Number(st.step_number ?? index + 1),
            agentCode: code,
            officeKey,
            agentName: getAgentDisplayName(code),
            roomNode: "",
            taskTitle: String(st.task_title ?? "Menjalankan tugas spesialis"),
            instruction: String(st.instruction ?? ""),
            reason: typeof st.reason === "string" ? st.reason : undefined,
            status: "queued",
            requiresApproval: false,
            summary: "",
          };
        });

        setTransientOverrides((prev) => ({
          ...prev,
          pemimpin: {
            activity: "kerja",
            label:
              plannedSteps.length > 0
                ? `membagi tugas ke ${plannedSteps.length} agen spesialis...`
                : "menyiapkan jawaban langsung...",
            bubble: goalSummary,
            visualState: "thinking",
            isLive: true,
          },
        }));

        const targetLocalId = activeLocalMissionIdRef.current;
        if (targetLocalId) {
          updateMissions((prev) =>
            prev.map((m) =>
              m.id === targetLocalId
                ? {
                    ...m,
                    runId: evt.run_id,
                    status: plannedSteps.length > 0 ? "delegating" : "synthesizing",
                    goalSummary,
                    steps: plannedSteps.length > 0 ? plannedSteps : m.steps,
                  }
                : m
            )
          );
        }
        return;
      }

      if (evt.type === "agent.handoff") {
        const targetKey = agentCodeToOfficeKey(evt.target_agent_code);
        if (targetKey) {
          setTransientOverrides((prev) => ({
            ...prev,
            [targetKey]: {
              activity: "kerja",
              label: evt.message || "menerima instruksi dari Manager...",
              bubble: evt.message || undefined,
              visualState: "walking_to",
              isLive: true,
            },
          }));
        }
        if (evt.target_agent_code) {
          updateMissions((prev) =>
            prev.map((m) => {
              if (m.runId !== evt.run_id && m.id !== activeLocalMissionIdRef.current) {
                return m;
              }
              return {
                ...m,
                status: "delegating",
                steps: m.steps.map((s) =>
                  s.agentCode === evt.target_agent_code && s.status === "queued"
                    ? { ...s, status: "working" }
                    : s
                ),
              };
            })
          );
        }
        return;
      }

      if (evt.type === "agent.state_changed") {
        const officeKey = agentCodeToOfficeKey(evt.agent_code);
        const wsTaskId =
          typeof evt.payload?.task_id === "string"
            ? evt.payload.task_id
            : undefined;
        const needsClarification = Boolean(evt.payload?.needs_clarification);

        if (evt.run_id === "catalog") {
          const isActive =
            typeof evt.payload?.is_active === "boolean"
              ? evt.payload.is_active
              : evt.state === "idle";
          setCatalogAgents((prev) =>
            prev.map((a) =>
              a.code === evt.agent_code ||
              (evt.agent_id && a.id === evt.agent_id)
                ? { ...a, is_active: isActive }
                : a
            )
          );
          if (evt.agent_id) {
            const aid = evt.agent_id;
            setDbLiveMap((prev) => ({
              ...prev,
              [aid]: {
                agent_id: aid,
                state: isActive ? "idle" : "resting",
                status_text: isActive ? "Siap menerima tugas" : "Nonaktif",
                current_task_id: null,
              },
            }));
          }
          if (officeKey) {
            setTransientOverrides((prev) => {
              const next = { ...prev };
              delete next[officeKey];
              return next;
            });
          }
          return;
        }

        if (!officeKey) return;

        if (
          evt.state === "working" ||
          evt.state === "thinking" ||
          evt.state === "listening" ||
          evt.state === "talking"
        ) {
          setTransientOverrides((prev) => ({
            ...prev,
            [officeKey]: {
              activity: "kerja",
              label: evt.message || "sedang memproses data bisnis...",
              bubble: evt.message || undefined,
              visualState: evt.state ?? "working",
              isLive: true,
            },
          }));
          updateMissions((prev) =>
            prev.map((m) => {
              if (
                m.runId !== evt.run_id &&
                m.id !== activeLocalMissionIdRef.current
              ) {
                return m;
              }
              return {
                ...m,
                steps: m.steps.map((s) =>
                  s.agentCode === evt.agent_code
                    ? {
                        ...s,
                        taskId: wsTaskId || s.taskId,
                        status: "working",
                        summary: evt.message || s.summary,
                      }
                    : s
                ),
              };
            })
          );
        } else if (evt.state === "done") {
          setTransientOverrides((prev) => ({
            ...prev,
            [officeKey]: {
              activity: "laporan",
              label: "selesai menyetor hasil ke Manager",
              bubble: evt.message || undefined,
              visualState: "done",
              isLive: true,
            },
          }));
          updateMissions((prev) =>
            prev.map((m) => {
              if (
                m.runId !== evt.run_id &&
                m.id !== activeLocalMissionIdRef.current
              ) {
                return m;
              }
              return {
                ...m,
                steps: m.steps.map((s) =>
                  s.agentCode === evt.agent_code
                    ? {
                        ...s,
                        taskId: wsTaskId || s.taskId,
                        status: "completed",
                        summary: evt.message || s.summary,
                      }
                    : s
                ),
              };
            })
          );
        } else if (evt.state === "error") {
          setTransientOverrides((prev) => ({
            ...prev,
            [officeKey]: {
              activity: "kerja",
              label: "terkendala saat memproses tugas",
              bubble: evt.message || undefined,
              visualState: "error",
              isLive: true,
            },
          }));
          updateMissions((prev) =>
            prev.map((m) => {
              if (
                m.runId !== evt.run_id &&
                m.id !== activeLocalMissionIdRef.current
              ) {
                return m;
              }
              return {
                ...m,
                steps: m.steps.map((s) =>
                  s.agentCode === evt.agent_code
                    ? {
                        ...s,
                        taskId: wsTaskId || s.taskId,
                        status: "failed",
                        requiresApproval: false,
                        summary: evt.message || s.summary,
                      }
                    : s
                ),
              };
            })
          );
        } else if (evt.state === "idle") {
          setTransientOverrides((prev) => {
            const next = { ...prev };
            delete next[officeKey];
            return next;
          });
          if (wsTaskId || needsClarification) {
            updateMissions((prev) =>
              prev.map((m) => {
                if (
                  m.runId !== evt.run_id &&
                  m.id !== activeLocalMissionIdRef.current
                ) {
                  return m;
                }
                return {
                  ...m,
                  steps: m.steps.map((s) =>
                    s.agentCode === evt.agent_code
                      ? {
                          ...s,
                          taskId: wsTaskId || s.taskId,
                          status: needsClarification
                            ? "needs_clarification"
                            : s.status,
                          summary: evt.message || s.summary,
                        }
                      : s
                  ),
                };
              })
            );
          }
        }
        return;
      }

      if (evt.type === "artifact.created") {
        const officeKey = agentCodeToOfficeKey(evt.agent_code);
        const wsTaskId =
          typeof evt.payload?.task_id === "string"
            ? evt.payload.task_id
            : undefined;
        if (officeKey) {
          setTransientOverrides((prev) => ({
            ...prev,
            [officeKey]: {
              activity: "laporan",
              label: "selesai menyetor hasil ke Manager",
              bubble: evt.message || undefined,
              visualState: "done",
              isLive: true,
            },
          }));
        }
        updateMissions((prev) =>
          prev.map((m) => {
            if (
              m.runId !== evt.run_id &&
              m.id !== activeLocalMissionIdRef.current
            ) {
              return m;
            }
            return {
              ...m,
              steps: m.steps.map((s) =>
                s.agentCode === evt.agent_code
                  ? {
                      ...s,
                      taskId: wsTaskId || s.taskId,
                      status: "completed",
                      summary: evt.message || s.summary,
                    }
                  : s
              ),
            };
          })
        );
        void refreshStockCount();
        bumpDataSync();
        return;
      }

      if (evt.type === "approval.required") {
        const officeKey = agentCodeToOfficeKey(evt.agent_code);
        const wsTaskId =
          typeof evt.payload?.task_id === "string"
            ? evt.payload.task_id
            : undefined;
        if (officeKey) {
          setTransientOverrides((prev) => ({
            ...prev,
            [officeKey]: {
              activity: "kerja",
              label: "menunggu persetujuan pemilik usaha",
              bubble: evt.message || undefined,
              visualState: "waiting_approval",
              isLive: true,
            },
          }));
        }
        if (businessId) {
          void loadPendingTasksFromSupabase(businessId);
        }
        updateMissions((prev) =>
          prev.map((m) => {
            if (
              m.runId !== evt.run_id &&
              m.id !== activeLocalMissionIdRef.current
            ) {
              return m;
            }
            return {
              ...m,
              steps: m.steps.map((s) =>
                s.agentCode === evt.agent_code
                  ? {
                      ...s,
                      taskId: wsTaskId || s.taskId,
                      status: "awaiting_approval",
                      requiresApproval: true,
                      summary: evt.message || s.summary,
                    }
                  : s
              ),
            };
          })
        );
        return;
      }

      if (evt.type === "approval.resolved") {
        const officeKey = agentCodeToOfficeKey(evt.agent_code);
        if (officeKey) {
          setTransientOverrides((prev) => {
            const next = { ...prev };
            delete next[officeKey];
            return next;
          });
        }
        if (businessId) {
          void loadPendingTasksFromSupabase(businessId);
          void refreshStockCount();
          bumpDataSync();
        }
        return;
      }

      if (evt.type === "run.completed") {
        if (evt.run_id === "demo_reset") {
          setTransientOverrides({});
          return;
        }
        setTransientOverrides((prev) => ({
          ...prev,
          pemimpin: {
            activity: "laporan",
            label: "rangkuman laporan tim selesai disusun",
            bubble: evt.message || "Seluruh tugas selesai dikoordinasikan.",
            visualState: "done",
            isLive: true,
          },
        }));
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          setTransientOverrides({});
        }, 6500);
        return;
      }

      if (evt.type === "run.failed") {
        setTransientOverrides({});
        updateMissions((prev) =>
          prev.map((m) => {
            if (
              m.runId !== evt.run_id &&
              m.id !== activeLocalMissionIdRef.current
            ) {
              return m;
            }
            const safeErrMsg = evt.message
              ? humanizeSystemError(evt.message)
              : m.errorMessage;
            return {
              ...m,
              status: "failed",
              errorMessage: safeErrMsg,
              steps: m.steps.map((s) =>
                s.status === "working" || s.status === "queued"
                  ? {
                      ...s,
                      status: "failed",
                      requiresApproval: false,
                      summary: safeErrMsg || s.summary,
                    }
                  : s
              ),
            };
          })
        );
      }
    },
    [
      bumpDataSync,
      businessId,
      loadPendingTasksFromSupabase,
      refreshStockCount,
      updateMissions,
    ]
  );

  // Connect WebSocket `/ws/3d-events/{businessId}` with clean auto-reconnect
  useEffect(() => {
    if (!businessId || typeof window === "undefined") return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let hasConnectedOnce = false;

    const connect = async () => {
      if (disposed) return;
      const accessToken = await getOrchestratorAccessToken();
      if (disposed) return;
      if (!accessToken) {
        setWsConnected(false);
        attempt += 1;
        const delayMs = Math.min(10000, 2200 * attempt);
        retryTimer = setTimeout(() => {
          void connect();
        }, delayMs);
        return;
      }
      try {
        ws = new WebSocket(getOrchestratorWsUrl(businessId, accessToken));
      } catch {
        setWsConnected(false);
        return;
      }

      ws.onopen = () => {
        if (disposed) return;
        const isReconnect = hasConnectedOnce;
        hasConnectedOnce = true;
        attempt = 0;
        setWsConnected(true);
        setBackendOnline(true);
        if (isReconnect) {
          void loadPendingTasksFromSupabase(businessId);
          bumpDataSync();
        }
      };

      ws.onmessage = (msg) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse(String(msg.data)) as Event3DPayload;
          handleWsEvent(parsed);
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onerror = () => {
        if (!disposed) {
          setWsConnected(false);
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsConnected(false);
        attempt += 1;
        const delayMs = Math.min(10000, 2200 * attempt);
        retryTimer = setTimeout(() => {
          void connect();
        }, delayMs);
      };
    };

    void connect();

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [
    bumpDataSync,
    businessId,
    handleWsEvent,
    loadPendingTasksFromSupabase,
    reconnectTick,
  ]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const toggleAgentActive = useCallback(
    async (backendCode: string, nextActive: boolean): Promise<boolean> => {
      if (!businessId) {
        showToast("Data bisnis belum siap. Tunggu sinkronisasi akun selesai.");
        return false;
      }

      const target = catalogAgents.find((a) => a.code === backendCode);
      const displayName = target?.name ?? getAgentDisplayName(backendCode);

      setCatalogAgents((prev) =>
        prev.map((a) =>
          a.code === backendCode ? { ...a, is_active: nextActive } : a
        )
      );
      if (target) {
        setDbLiveMap((prev) => ({
          ...prev,
          [target.id]: {
            agent_id: target.id,
            state: nextActive ? "idle" : "resting",
            status_text: nextActive ? "Siap menerima tugas" : "Nonaktif",
            current_task_id: null,
          },
        }));
      }

      if (!nextActive) {
        const officeKey = agentCodeToOfficeKey(backendCode);
        if (officeKey) {
          setTransientOverrides((prev) => {
            if (!prev[officeKey]) return prev;
            const next = { ...prev };
            delete next[officeKey];
            return next;
          });
        }
      }

      try {
        await toggleBusinessAgent(businessId, backendCode, nextActive);
        bumpDataSync();
      } catch (err) {
        setCatalogAgents((prev) =>
          prev.map((a) =>
            a.code === backendCode ? { ...a, is_active: !nextActive } : a
          )
        );
        if (target) {
          setDbLiveMap((prev) => ({
            ...prev,
            [target.id]: {
              agent_id: target.id,
              state: !nextActive ? "idle" : "resting",
              status_text: !nextActive ? "Siap menerima tugas" : "Nonaktif",
              current_task_id: null,
            },
          }));
        }
        showToast(
          `Gagal mengubah status ${displayName}: ${
            err instanceof Error && err.message.trim()
              ? err.message
              : "Backend tidak merespons."
          }`
        );
        return false;
      }

      showToast(
        nextActive
          ? `${displayName} diaktifkan dan tampil di Beranda.`
          : `${displayName} dinonaktifkan dari Beranda.`
      );
      return true;
    },
    [bumpDataSync, businessId, catalogAgents, showToast]
  );

  const submitCommand = useCallback(
    async (rawCommand: string): Promise<MissionRunItem | null> => {
      const initialTrimmed = rawCommand.trim();
      if (!initialTrimmed || isRunning) return null;
      if (!businessId) {
        showToast("Data bisnis belum siap. Tunggu sinkronisasi akun selesai.");
        return null;
      }

      let trimmed = initialTrimmed;
      const isContinuePhrase =
        /^(?:ok(?:e|ee|ay)?\s+)?(?:(?:sudah|udah)\s+(?:aktif|nyala|selesai|siap)[\s,.!]*)?(?:lanjut(?:kan)?|jalan(?:kan)?|proses(?:\s+lagi)?|eksekusi|gas)\b/i.test(
          initialTrimmed
        ) || /^(?:ok(?:e|ee|ay)?\s+)?(?:sudah|udah)\s+(?:aktif|nyala)\b/i.test(initialTrimmed);

      if (pendingBlockedCommand) {
        const activeNow = new Set(
          catalogAgents.filter((a) => a.is_active).map((a) => a.code)
        );
        const nowReady = pendingBlockedCommand.requiredCodes.some((c) =>
          activeNow.has(c)
        );
        if (isContinuePhrase && nowReady) {
          trimmed = pendingBlockedCommand.command;
          const oldBlockedId = pendingBlockedCommand.missionId;
          setPendingBlockedCommand(null);
          updateMissions((prev) =>
            prev.map((m) =>
              m.id === oldBlockedId ? { ...m, errorMessage: null } : m
            )
          );
        } else {
          setPendingBlockedCommand(null);
        }
      }

      if (catalogAgents.length > 0) {
        const activeCodes = new Set(
          catalogAgents.filter((a) => a.is_active).map((a) => a.code)
        );
        const catalogCodeMap = new Map(
          catalogAgents.map((a) => [a.code, a.name])
        );

        let missingAgentNotice: string | null = null;
        let blockedCodes: string[] = [];
        let blockedLabel = "AI Agent";

        if (activeCodes.size === 0) {
          blockedCodes = catalogAgents.map((a) => a.code);
          blockedLabel = "Semua Agent";
          missingAgentNotice =
            "Saat ini **tidak ada agent yang aktif** untuk mengerjakan perintah Anda.\n\nSilakan aktifkan lewat tombol di bawah atau di halaman **Katalog Agent** — tugas ini akan otomatis dilanjutkan begitu agent aktif.";
        } else {
          const domainChecks: Array<{
            pattern: RegExp;
            codes: string[];
            label: string;
          }> = [
            {
              pattern:
                /(kasir|nota|struk|transaksi|penjualan|omzet|bayar|\bpos\b|pembelian)/i,
              codes: ["kasir_agent", "akuntan_agent"],
              label: "Kasir / Transaksi",
            },
            {
              pattern:
                /(laporan keuangan|laba|rugi|neraca|pajak|pembukuan|pengeluaran|keuangan|jurnal|akuntan)/i,
              codes: ["akuntan_agent", "kasir_agent"],
              label: "Akuntan / Keuangan",
            },
            {
              pattern:
                /(stok|gudang|inventaris|inventory|restock|barang habis|opname|sku|expired|kadaluarsa)/i,
              codes: ["gudang_agent"],
              label: "Gudang & Stok",
            },
            {
              pattern:
                /(jadwal|booking|antrean|kalender|reminder|pengingat|shift|meeting|rapat|agenda|deadline|jam kerja)/i,
              codes: ["penjadwal_agent"],
              label: "Penjadwal",
            },
            {
              pattern:
                /(caption|copywriting|artikel|konten|iklan|postingan|script|headline|reels|tiktok)/i,
              codes: ["copywriter_agent", "promo_agent"],
              label: "Copywriter / Pemasaran",
            },
            {
              pattern:
                /(promo|diskon|flash sale|voucher|bundling|campaign|kampanye)/i,
              codes: ["promo_agent", "copywriter_agent"],
              label: "Promo & Campaign",
            },
            {
              pattern:
                /(balas chat|whatsapp|\bwa\b|komplain|\bdm\b|pelanggan tanya|customer service|\bcs\b)/i,
              codes: ["balas_chat_agent"],
              label: "Balas Chat Pelanggan",
            },
            {
              pattern:
                /(analisis|analisa|tren|trend|insight|performa|produk terlaris|evaluasi|prediksi|forecast)/i,
              codes: ["analis_agent"],
              label: "Analis Bisnis",
            },
          ];

          for (const check of domainChecks) {
            if (!check.pattern.test(trimmed)) continue;
            const availableInCatalog = check.codes.filter((c) =>
              catalogCodeMap.has(c)
            );
            if (availableInCatalog.length === 0) continue;
            const hasActiveMatch = availableInCatalog.some((c) =>
              activeCodes.has(c)
            );
            if (!hasActiveMatch) {
              const requiredNames = availableInCatalog
                .map((c) => catalogCodeMap.get(c) || getAgentDisplayName(c))
                .join(" atau ");
              blockedCodes = availableInCatalog;
              blockedLabel = requiredNames;
              missingAgentNotice = `Tidak ada agent aktif yang dapat menangani tugas **${check.label}**.\n\nAgent yang diperlukan (**${requiredNames}**) saat ini sedang **Tidak Aktif**. Silakan aktifkan lewat tombol di bawah atau di halaman **Katalog Agent** — tugas ini akan otomatis dilanjutkan begitu agent aktif.`;
              break;
            }
          }
        }

        if (missingAgentNotice) {
          const blockedId = `blocked_${Date.now()}`;
          const blockedMission: MissionRunItem = {
            id: blockedId,
            runId: null,
            sessionId,
            command: trimmed,
            createdAt: new Date().toISOString(),
            status: "completed",
            goalSummary:
              "Tidak ada agent aktif yang dapat menangani perintah ini",
            finalReply: missingAgentNotice,
            errorMessage: "NO_ACTIVE_AGENT",
            steps: [],
            pendingApprovals: [],
          };
          updateMissions((prev) => [blockedMission, ...prev]);
          setSelectedMissionId(blockedId);
          setPendingBlockedCommand({
            missionId: blockedId,
            sessionId,
            command: trimmed,
            requiredCodes: blockedCodes,
            label: blockedLabel,
          });
          return blockedMission;
        }
      }

      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      setErrorMessage(null);
      setIsRunning(true);

      const localId = `cmd_${Date.now()}`;
      activeLocalMissionIdRef.current = localId;

      const optimisticMission: MissionRunItem = {
        id: localId,
        runId: null,
        sessionId,
        command: trimmed,
        createdAt: new Date().toISOString(),
        status: "planning",
        goalSummary: "Manager sedang menganalisis perintah dan memilih agen...",
        finalReply: "",
        errorMessage: null,
        steps: [],
        pendingApprovals: [],
      };

      updateMissions((prev) => [optimisticMission, ...prev]);
      setSelectedMissionId(localId);

      // Immediately switch Bima (Manager) into active working mode in 3D
      setTransientOverrides({
        pemimpin: {
          activity: "kerja",
          label: "menganalisis perintah & menyusun delegasi tim...",
          bubble: `Memproses perintah: "${trimmed.slice(0, 72)}"`,
          visualState: "thinking",
          isLive: true,
        },
      });

      try {
        const res = await sendOrchestrateCommand({
          businessId,
          message: trimmed,
          sessionId,
        });

        setBackendOnline(true);
        if (res.session_id) {
          setSessionId(res.session_id);
        }

        const finalSteps: MissionStepView[] = res.steps.map((s) => ({
          stepNumber: s.step_number,
          agentCode: s.agent_code,
          officeKey: agentCodeToOfficeKey(s.agent_code) ?? s.agent_code,
          agentName: s.agent_name || getAgentDisplayName(s.agent_code),
          roomNode: s.room_node,
          taskTitle: s.agent_name,
          instruction: "",
          taskId: s.task_id ?? null,
          status:
            s.requires_approval || s.status === "awaiting_approval"
              ? "awaiting_approval"
              : s.status === "needs_clarification"
                ? "needs_clarification"
                : s.status === "rejected"
                  ? "rejected"
                  : s.status === "failed"
                    ? "failed"
                    : "completed",
          requiresApproval: s.requires_approval,
          summary: s.summary,
          data: s.data,
        }));

        const completedMission: MissionRunItem = {
          id: localId,
          runId: res.run_id,
          sessionId: res.session_id ?? sessionId,
          command: trimmed,
          createdAt: optimisticMission.createdAt,
          status: "completed",
          goalSummary: res.goal_summary || "Instruksi selesai dikoordinasikan",
          finalReply: res.final_reply,
          errorMessage: null,
          steps: finalSteps,
          pendingApprovals: res.pending_approvals ?? [],
        };

        updateMissions((prev) =>
          prev.map((m) => (m.id === localId ? completedMission : m))
        );

        // Reflect completion summary in 3D even if WebSocket was briefly reconnecting
        const completionOverrides: Record<string, OfficeAgentOverride> = {
          pemimpin: {
            activity: "laporan",
            label: "rangkuman tugas siap dibaca",
            bubble: res.goal_summary || "Seluruh laporan tim sudah terangkum.",
            visualState: "done",
            isLive: true,
          },
        };
        for (const step of finalSteps) {
          completionOverrides[step.officeKey] = step.requiresApproval
            ? {
                activity: "kerja",
                label: "menunggu persetujuan pemilik usaha",
                bubble: step.summary,
                visualState: "waiting_approval",
                isLive: true,
              }
            : step.status === "needs_clarification"
              ? {
                  activity: "kerja",
                  label: "meminta kelengkapan data dari pemilik",
                  bubble: step.summary,
                  visualState: "waiting_approval",
                  isLive: true,
                }
              : {
                  activity: "laporan",
                  label: "selesai menyetor hasil ke Manager",
                  bubble: step.summary,
                  visualState: "done",
                  isLive: true,
                };
        }
        setTransientOverrides(completionOverrides);

        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          setTransientOverrides({});
        }, 6500);

        const effectiveBizId = res.business_id || businessId;
        if (res.business_id && res.business_id !== businessId) {
          await refreshWorkspace();
        }
        await Promise.all([
          loadPendingTasksFromSupabase(effectiveBizId),
          refreshStockCount(),
        ]);
        bumpDataSync();

        const clarificationStep = res.steps.find(
          (s) =>
            s.status === "needs_clarification" &&
            s.data &&
            typeof s.data === "object" &&
            "clarification_form" in s.data
        );
        if (clarificationStep?.data?.clarification_form) {
          setClarificationPrompt({
            missionId: completedMission.id,
            form: clarificationStep.data
              .clarification_form as ClarificationFormPayload,
          });
        }

        const hasClarification = res.steps.some(
          (s) => s.status === "needs_clarification"
        );
        showToast(
          hasClarification
            ? "Data belum lengkap — lihat balasan Bima untuk melengkapinya."
            : res.steps.length > 0
              ? `Manager menyelesaikan koordinasi dengan ${res.steps.length} agen.`
              : "Balasan Manager AI telah diterima."
        );

        return completedMission;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Tidak dapat terhubung ke asisten AI saat ini.";
        const friendlyMsg = humanizeSystemError(msg);

        if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
          setBackendOnline(false);
        }

        setErrorMessage(friendlyMsg);
        setTransientOverrides({});
        updateMissions((prev) =>
          prev.map((m) =>
            m.id === localId
              ? {
                  ...m,
                  status: "failed",
                  goalSummary: "Eksekusi perintah terhenti",
                  errorMessage: friendlyMsg,
                }
              : m
          )
        );
        showToast(friendlyMsg);
        return null;
      } finally {
        activeLocalMissionIdRef.current = null;
        setIsRunning(false);
      }
    },
    [
      bumpDataSync,
      businessId,
      catalogAgents,
      isRunning,
      loadPendingTasksFromSupabase,
      pendingBlockedCommand,
      refreshStockCount,
      refreshWorkspace,
      sessionId,
      showToast,
      updateMissions,
    ]
  );

  const dismissPendingBlockedCommand = useCallback(() => {
    setPendingBlockedCommand(null);
  }, []);

  const activateAgentsAndResume = useCallback(async () => {
    if (!pendingBlockedCommand || isRunning) return;
    const pending = pendingBlockedCommand;
    const targetCode =
      pending.requiredCodes.find((code) =>
        catalogAgents.some((a) => a.code === code && !a.is_active)
      ) ?? pending.requiredCodes[0];
    if (!targetCode) return;

    autoResumingBlockedIdRef.current = pending.missionId;
    const ok = await toggleAgentActive(targetCode, true);
    if (!ok) {
      autoResumingBlockedIdRef.current = null;
      return;
    }

    setPendingBlockedCommand(null);
    updateMissions((prev) =>
      prev.map((m) =>
        m.id === pending.missionId ? { ...m, errorMessage: null } : m
      )
    );
    await submitCommand(pending.command);
    autoResumingBlockedIdRef.current = null;
  }, [
    catalogAgents,
    isRunning,
    pendingBlockedCommand,
    submitCommand,
    toggleAgentActive,
    updateMissions,
  ]);

  useEffect(() => {
    if (!pendingBlockedCommand || isRunning) return;
    if (autoResumingBlockedIdRef.current === pendingBlockedCommand.missionId) {
      return;
    }
    const activeNow = new Set(
      catalogAgents.filter((a) => a.is_active).map((a) => a.code)
    );
    const ready = pendingBlockedCommand.requiredCodes.some((c) =>
      activeNow.has(c)
    );
    if (!ready) return;

    const pending = pendingBlockedCommand;
    autoResumingBlockedIdRef.current = pending.missionId;
    void (async () => {
      setPendingBlockedCommand(null);
      updateMissions((prev) =>
        prev.map((m) =>
          m.id === pending.missionId ? { ...m, errorMessage: null } : m
        )
      );
      await submitCommand(pending.command);
      autoResumingBlockedIdRef.current = null;
    })();
  }, [
    catalogAgents,
    isRunning,
    pendingBlockedCommand,
    submitCommand,
    updateMissions,
  ]);

  const decideApproval = useCallback(
    async (taskId: string, decision: "approve" | "reject", note?: string) => {
      if (!businessId || decidingTaskId) return;
      setDecidingTaskId(taskId);
      try {
        lastLocalDecisionAtRef.current = Date.now();
        if (realtimeTaskSyncTimerRef.current) {
          clearTimeout(realtimeTaskSyncTimerRef.current);
          realtimeTaskSyncTimerRef.current = null;
        }
        await decideOrchestratorTask({ taskId, decision, note });
        lastLocalDecisionAtRef.current = Date.now();
        setPendingApprovals((prev) => prev.filter((p) => p.task_id !== taskId));
        setPendingTaskTotalCount((prev) => Math.max(0, prev - 1));
        updateMissions((prev) =>
          prev.map((m) => {
            const hasStep = m.steps.some((s) => s.taskId === taskId);
            if (!hasStep) return m;
            const remainingApprovals = m.pendingApprovals.filter(
              (p) => p.task_id !== taskId
            );
            const nextSteps = m.steps.map((s) =>
              s.taskId === taskId
                ? {
                    ...s,
                    requiresApproval: false,
                    status:
                      decision === "approve"
                        ? ("completed" as const)
                        : ("rejected" as const),
                    summary:
                      decision === "reject" && note
                        ? `Ditolak oleh pemilik bisnis: ${note}`
                        : s.summary,
                  }
                : s
            );
            const decisionLine =
              decision === "approve"
                ? "\n\n---\n**Keputusan Pemilik:** Disetujui dan perubahan telah disimpan ke sistem."
                : `\n\n---\n**Keputusan Pemilik:** Permintaan ditolak${note ? ` (${note})` : ""}.`;
            const nextFinalReply = m.finalReply.includes("**Keputusan Pemilik:**")
              ? m.finalReply
              : `${m.finalReply}${decisionLine}`;
            return {
              ...m,
              status: remainingApprovals.length === 0 ? "completed" : m.status,
              pendingApprovals: remainingApprovals,
              steps: nextSteps,
              finalReply: remainingApprovals.length === 0 ? nextFinalReply : m.finalReply,
            };
          })
        );
        await refreshStockCount();
        bumpDataSync();
        showToast(
          decision === "approve"
            ? "Tindakan agen disetujui dan dijalankan."
            : "Draf tindakan agen ditolak."
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : "Gagal memproses keputusan persetujuan."
        );
      } finally {
        setDecidingTaskId(null);
      }
    },
    [
      bumpDataSync,
      businessId,
      decidingTaskId,
      refreshStockCount,
      showToast,
      updateMissions,
    ]
  );

  const resetAgentsToIdle = useCallback(async () => {
    if (!businessId) return;
    try {
      await resetOrchestratorAgentsIdle(businessId);
      setTransientOverrides({});
      showToast("Status seluruh agen 3D dikembalikan ke siaga.");
    } catch (err) {
      setTransientOverrides({});
      showToast(
        err instanceof Error
          ? err.message
          : "Status lokal direset (server orchestrator belum merespons)."
      );
    }
  }, [businessId, showToast]);

  const selectChatSession = useCallback(
    (targetSessionId: string) => {
      const found = chatSessions.find((s) => s.id === targetSessionId);
      if (!found) return;
      // Keep active Web sessionId separate from WhatsApp sessions so new Web chats don't mix into WA
      setSessionId(found.channel === "web" ? found.id : null);
      setMissions(found.turns);
      setSelectedMissionId(found.turns[0]?.id ?? null);
      setErrorMessage(null);
      if (businessId && typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            getStorageKey(businessId),
            JSON.stringify(found.turns.slice(0, 30))
          );
        } catch {
          // Ignore
        }
      }
    },
    [businessId, chatSessions]
  );

  const clearMissionHistory = useCallback(() => {
    setMissions([]);
    setSelectedMissionId(null);
    setSessionId(null);
    setErrorMessage(null);
    setPendingBlockedCommand(null);
    if (businessId && typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(getStorageKey(businessId));
      } catch {
        // Ignore
      }
    }
  }, [businessId]);

  const retryConnection = useCallback(async () => {
    setErrorMessage(null);
    setReconnectTick((c) => c + 1);
    if (businessId) {
      await hydrateInitialState(businessId);
    } else {
      try {
        await checkOrchestratorHealth();
        setBackendOnline(true);
      } catch {
        setBackendOnline(false);
      }
    }
  }, [businessId, hydrateInitialState]);

  const initialLoading = Boolean(businessId) && hydratedBizId !== businessId;
  const scopedCatalog = useMemo(
    () => (businessId ? catalogAgents : []),
    [businessId, catalogAgents]
  );
  const scopedPendingApprovals = useMemo(
    () => (businessId ? pendingApprovals : []),
    [businessId, pendingApprovals]
  );
  const scopedMissions = useMemo(
    () => (businessId ? missions : []),
    [businessId, missions]
  );

  // Combine Supabase `agent_live_status` + WebSocket transient choreography into 3D overrides
  const officeOverrides = useMemo(() => {
    if (!businessId) return {};
    const merged: Record<string, OfficeAgentOverride> = {};
    const codeById = new Map(scopedCatalog.map((a) => [a.id, a.code]));

    for (const row of Object.values(dbLiveMap)) {
      const code = codeById.get(row.agent_id);
      const officeKey = agentCodeToOfficeKey(code);
      if (!officeKey) continue;

      if (row.state === "working") {
        merged[officeKey] = {
          activity: "kerja",
          label: row.status_text || "sedang mengerjakan tugas...",
          bubble: row.status_text || undefined,
          visualState: "working",
          isLive: true,
        };
      } else if (row.state === "waiting_approval") {
        merged[officeKey] = {
          activity: "kerja",
          label: row.status_text || "menunggu persetujuan pemilik usaha",
          bubble: row.status_text || undefined,
          visualState: "waiting_approval",
          isLive: true,
        };
      }
    }

    for (const [key, ov] of Object.entries(transientOverrides)) {
      merged[key] = ov;
    }

    return merged;
  }, [businessId, dbLiveMap, scopedCatalog, transientOverrides]);

  const liveAgentKeys = useMemo(
    () => Object.keys(officeOverrides),
    [officeOverrides]
  );

  const waitingByOfficeKey = useMemo(() => {
    const grouped: Record<string, string[]> = {};
    for (const item of scopedPendingApprovals) {
      const key = agentCodeToOfficeKey(item.agent_code);
      if (!key) continue;
      if (!grouped[key]) grouped[key] = [];
      grouped[key]!.push(item.summary);
    }
    return grouped;
  }, [scopedPendingApprovals]);

  const activeAgentCount = useMemo(
    () => scopedCatalog.filter((a) => a.is_active && a.is_available).length,
    [scopedCatalog]
  );

  const pendingTaskCount = businessId
    ? Math.max(pendingTaskTotalCount, scopedPendingApprovals.length)
    : 0;

  const value = useMemo<OrchestratorContextValue>(
    () => ({
      backendOnline,
      wsConnected,
      initialLoading,
      isRunning,
      decidingTaskId,
      errorMessage,
      catalogAgents: scopedCatalog,
      problemCodes,
      setProblemCodes,
      workHours,
      setWorkHours,
      activeAgentCount,
      pendingTaskCount,
      pendingApprovals: scopedPendingApprovals,
      missions: scopedMissions,
      selectedMissionId,
      eventFeed,
      officeOverrides,
      liveAgentKeys,
      waitingByOfficeKey,
      orchestratorUrl: ORCHESTRATOR_BASE_URL,
      chatSessions,
      activeSessionId: sessionId,
      selectChatSession,
      clarificationPrompt,
      openClarificationModal,
      closeClarificationModal,
      markClarificationSubmitted,
      selectMission: setSelectedMissionId,
      submitCommand,
      pendingBlockedCommand,
      activateAgentsAndResume,
      dismissPendingBlockedCommand,
      refreshProblemCodes,
      toggleAgentActive,
      decideApproval,
      resetAgentsToIdle,
      clearMissionHistory,
      retryConnection,
    }),
    [
      activeAgentCount,
      backendOnline,
      chatSessions,
      clearMissionHistory,
      closeClarificationModal,
      clarificationPrompt,
      decideApproval,
      decidingTaskId,
      errorMessage,
      eventFeed,
      initialLoading,
      isRunning,
      liveAgentKeys,
      markClarificationSubmitted,
      officeOverrides,
      openClarificationModal,
      pendingTaskCount,
      pendingBlockedCommand,
      activateAgentsAndResume,
      dismissPendingBlockedCommand,
      problemCodes,
      refreshProblemCodes,
      workHours,
      resetAgentsToIdle,
      retryConnection,
      scopedCatalog,
      scopedMissions,
      scopedPendingApprovals,
      selectChatSession,
      selectedMissionId,
      sessionId,
      submitCommand,
      toggleAgentActive,
      waitingByOfficeKey,
      wsConnected,
    ]
  );

  return (
    <OrchestratorContext.Provider value={value}>
      {children}
    </OrchestratorContext.Provider>
  );
}

export function useOrchestrator() {
  const ctx = useContext(OrchestratorContext);
  if (!ctx) {
    throw new Error(
      "useOrchestrator must be used within an OrchestratorProvider"
    );
  }
  return ctx;
}
