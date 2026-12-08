import type { Activity } from "@/components/office/office";

export type DbAgentState = "idle" | "working" | "waiting_approval" | "resting";

export type Visual3DState =
  | "idle"
  | "listening"
  | "thinking"
  | "walking_to"
  | "working"
  | "talking"
  | "waiting_approval"
  | "done"
  | "error";

export type EventType3D =
  | "connection.ready"
  | "run.started"
  | "agent.state_changed"
  | "agent.handoff"
  | "approval.required"
  | "approval.resolved"
  | "artifact.created"
  | "run.completed"
  | "run.failed";

export interface Event3DPayload {
  event_id: string;
  run_id: string;
  business_id: string;
  timestamp: string;
  type: EventType3D;
  agent_code?: string | null;
  agent_id?: number | null;
  room_node?: string | null;
  state?: Visual3DState | null;
  target_agent_code?: string | null;
  target_room_node?: string | null;
  message: string;
  payload?: Record<string, unknown>;
}

export interface AgentStepResult {
  step_number: number;
  agent_code: string;
  agent_name: string;
  room_node: string;
  task_id?: string | null;
  status: string;
  requires_approval: boolean;
  summary: string;
  data: Record<string, unknown>;
}

export interface PendingApprovalItem {
  task_id: string;
  agent_code: string;
  agent_name: string;
  summary: string;
  draft?: Record<string, unknown>;
}

export interface OrchestrateResponse {
  run_id: string;
  business_id: string;
  session_id?: string | null;
  goal_summary: string;
  final_reply: string;
  steps: AgentStepResult[];
  pending_approvals: PendingApprovalItem[];
}

export interface OrchestratorHealth {
  status: string;
  supabase_url?: string;
  supabase_service_key_configured?: boolean;
  gemini_api_key_configured?: boolean;
  gemini_model?: string;
  catalog_agents_count?: number;
}

export interface CatalogAgentMeta {
  id: number;
  code: string;
  name: string;
  description: string;
  room_node: string;
  character_color: string;
  is_available: boolean;
  is_active: boolean;
  live_state: DbAgentState;
  status_text: string | null;
  current_task_id: string | null;
}

export type MissionStepStatus =
  | "queued"
  | "working"
  | "completed"
  | "awaiting_approval"
  | "needs_clarification"
  | "rejected"
  | "failed";

export interface ClarificationFormPayload {
  kind: "stok" | "keuangan";
  action: string;
  errors: string[];
  prefill: Record<string, string | number | null | undefined>;
}

export interface MissionStepView {
  stepNumber: number;
  agentCode: string;
  officeKey: string;
  agentName: string;
  roomNode: string;
  taskTitle: string;
  instruction: string;
  reason?: string;
  taskId?: string | null;
  status: MissionStepStatus;
  requiresApproval: boolean;
  summary: string;
  data?: Record<string, unknown>;
}

export type MissionRunStatus =
  | "planning"
  | "delegating"
  | "synthesizing"
  | "completed"
  | "failed";

export interface MissionRunItem {
  id: string;
  runId: string | null;
  sessionId: string | null;
  command: string;
  createdAt: string;
  status: MissionRunStatus;
  goalSummary: string;
  finalReply: string;
  errorMessage: string | null;
  clarificationSubmitted?: boolean;
  steps: MissionStepView[];
  pendingApprovals: PendingApprovalItem[];
}

export interface OfficeAgentOverride {
  activity: Activity;
  label: string;
  bubble?: string;
  visualState?: Visual3DState;
  isLive?: boolean;
}

const AGENT_CODE_TO_OFFICE_KEY: Record<string, string> = {
  manager: "pemimpin",
  pemimpin: "pemimpin",
  kasir_agent: "kasir",
  kasir: "kasir",
  akuntan_agent: "akuntan",
  akuntan: "akuntan",
  gudang_agent: "gudang",
  gudang: "gudang",
  penjadwal_agent: "penjadwal",
  penjadwal: "penjadwal",
  copywriter_agent: "copywriter",
  copywriter: "copywriter",
  promo_agent: "promo",
  promo: "promo",
  balas_chat_agent: "balas_chat",
  balas_chat: "balas_chat",
  analis_agent: "analis",
  analis: "analis",
};

const OFFICE_KEY_DISPLAY_NAME: Record<string, string> = {
  pemimpin: "Bima (Manager)",
  kasir: "Agen Kasir",
  akuntan: "Agen Akuntan",
  gudang: "Agen Gudang",
  penjadwal: "Agen Penjadwal",
  copywriter: "Agen Copywriter",
  promo: "Agen Promo",
  balas_chat: "Agen Balas Chat",
  analis: "Agen Analis",
};

export function agentCodeToOfficeKey(
  agentCode: string | null | undefined
): string | null {
  if (!agentCode) return null;
  const normalized = agentCode.trim().toLowerCase();
  if (AGENT_CODE_TO_OFFICE_KEY[normalized]) {
    return AGENT_CODE_TO_OFFICE_KEY[normalized];
  }
  const stripped = normalized.replace(/_agent$/, "");
  return AGENT_CODE_TO_OFFICE_KEY[stripped] ?? null;
}

export function getAgentDisplayName(
  agentCodeOrKey: string | null | undefined,
  fallback?: string
): string {
  const key = agentCodeToOfficeKey(agentCodeOrKey);
  if (key && OFFICE_KEY_DISPLAY_NAME[key]) {
    return OFFICE_KEY_DISPLAY_NAME[key];
  }
  return fallback || agentCodeOrKey || "Agen Spesialis";
}
