import { createClient } from "@/lib/supabase";
import type {
  CatalogAgentMeta,
  OrchestrateResponse,
  OrchestratorHealth,
} from "./types";

export const ORCHESTRATOR_BASE_URL = (
  process.env.NEXT_PUBLIC_ORCHESTRATOR_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function getOrchestratorWsUrl(
  businessId: string,
  accessToken?: string | null
): string {
  const wsBase = ORCHESTRATOR_BASE_URL.replace(/^http/i, "ws");
  const base = `${wsBase}/ws/3d-events/${encodeURIComponent(businessId)}`;
  return accessToken ? `${base}?token=${encodeURIComponent(accessToken)}` : base;
}

export async function getOrchestratorAccessToken(): Promise<string | null> {
  try {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      session?.expires_at &&
      session.expires_at - nowSec < 30 &&
      session.refresh_token
    ) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) {
        return refreshed.session.access_token;
      }
    }
    if (session?.access_token) {
      return session.access_token;
    }
  } catch {
    // Ignore session lookup failure
  }
  return null;
}

export function resolveOrchestratorAssetUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return "";
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const clean = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${ORCHESTRATOR_BASE_URL}${clean}`;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getOrchestratorAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown; message?: unknown };
    if (typeof body.detail === "string" && body.detail.trim()) {
      return body.detail;
    }
    if (typeof body.message === "string" && body.message.trim()) {
      return body.message;
    }
  } catch {
    // Ignore JSON parse error
  }
  if (res.status === 503 || res.status === 502 || res.status === 504) {
    return "Layanan asisten AI sedang sibuk atau lambat merespons. Silakan coba lagi sebentar.";
  }
  if (res.status >= 500) {
    return "Maaf, terjadi kendala sementara di sistem kami. Silakan coba lagi.";
  }
  return "Permintaan belum dapat diproses. Silakan periksa kembali pesan atau data Anda.";
}

export async function checkOrchestratorHealth(): Promise<OrchestratorHealth> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${ORCHESTRATOR_BASE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(await parseErrorDetail(res));
    }
    return (await res.json()) as OrchestratorHealth;
  } finally {
    clearTimeout(timer);
  }
}

export interface WhatsAppConnectionInfo {
  business_id: string;
  phone_number: string;
  provider: string;
  status: "pending" | "connected" | "disconnected" | "error";
  connected_at?: string | null;
  last_checked_at?: string | null;
}

export interface ReportScheduleInfo {
  id?: string;
  business_id?: string;
  is_active: boolean;
  send_time: string;
}

export interface BusinessOrchestratorContext {
  business: Record<string, unknown>;
  preferences: {
    autonomy_mode?: "ask_first" | "allow_all";
    tone?: "casual" | "formal" | "friendly";
    work_start?: string;
    work_end?: string;
  };
  whatsapp_connection?: WhatsAppConnectionInfo | null;
  report_schedule?: ReportScheduleInfo | null;
  agents: CatalogAgentMeta[];
  active_agents: CatalogAgentMeta[];
}

export async function fetchBusinessOrchestratorContext(
  businessId: string
): Promise<BusinessOrchestratorContext> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/context`,
    {
      method: "GET",
      headers: {
        ...authHeaders,
      },
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return (await res.json()) as BusinessOrchestratorContext;
}

export async function sendOrchestrateCommand(params: {
  businessId: string;
  message: string;
  sessionId?: string | null;
}): Promise<OrchestrateResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${ORCHESTRATOR_BASE_URL}/api/v1/orchestrate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders,
    },
    body: JSON.stringify({
      business_id: params.businessId,
      message: params.message,
      session_id: params.sessionId ?? null,
      channel: "web",
    }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return (await res.json()) as OrchestrateResponse;
}

export async function toggleBusinessAgent(
  businessId: string,
  agentCode: string,
  isActive: boolean
): Promise<{
  id: number;
  code: string;
  name: string;
  room_node: string;
  is_active: boolean;
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/agents/${encodeURIComponent(agentCode)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({ is_active: isActive }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return (await res.json()) as {
    id: number;
    code: string;
    name: string;
    room_node: string;
    is_active: boolean;
  };
}

export async function decideOrchestratorTask(params: {
  taskId: string;
  decision: "approve" | "reject";
  note?: string;
}): Promise<Record<string, unknown>> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/tasks/${encodeURIComponent(params.taskId)}/decide`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        decision: params.decision,
        note: params.note ?? null,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return (await res.json()) as Record<string, unknown>;
}

export async function resetOrchestratorAgentsIdle(
  businessId: string
): Promise<{ business_id: string; reset_agents: number }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/demo/reset-status`,
    {
      method: "POST",
      headers: {
        ...authHeaders,
      },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return (await res.json()) as { business_id: string; reset_agents: number };
}


export async function connectWhatsAppBot(
  businessId: string,
  phoneNumber: string,
  provider?: string
): Promise<{
  business_id: string;
  connection: WhatsAppConnectionInfo;
  delivery: { sent?: boolean; simulated?: boolean; reason?: string };
  wa_configured?: boolean;
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/whatsapp/connect`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        phone_number: phoneNumber,
        provider: provider ?? null,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function testWhatsAppBot(
  businessId: string,
  message?: string
): Promise<{
  business_id: string;
  phone_number: string;
  delivery: { sent?: boolean; simulated?: boolean; reason?: string };
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/whatsapp/test`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({ message: message ?? null }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function disconnectWhatsAppBot(
  businessId: string
): Promise<{ business_id: string; connection: WhatsAppConnectionInfo }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/whatsapp/disconnect`,
    {
      method: "DELETE",
      headers: {
        ...authHeaders,
      },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function updateOrchestratorPreferences(
  businessId: string,
  prefs: {
    autonomy_mode?: "ask_first" | "allow_all";
    tone?: "casual" | "formal" | "friendly";
    work_start?: string;
    work_end?: string;
  }
): Promise<Record<string, unknown>> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/preferences`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify(prefs),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function updateReportSchedule(
  businessId: string,
  schedule: { is_active: boolean; send_time?: string | null }
): Promise<Record<string, unknown>> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/report-schedule`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify(schedule),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function triggerDailyReportRun(
  businessId: string
): Promise<{ business_id: string; title: string; date: string }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/reports/daily/run`,
    {
      method: "POST",
      headers: {
        ...authHeaders,
      },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export interface BusinessSettingsBundle {
  business_id: string;
  timezone: string;
  preferences: {
    autonomy_mode?: "ask_first" | "allow_all";
    tone?: "casual" | "formal" | "friendly";
    work_start?: string;
    work_end?: string;
  } | null;
  report_schedule: ReportScheduleInfo | null;
  whatsapp_connection: WhatsAppConnectionInfo | null;
  wa_configured?: boolean;
  akuntan_active?: boolean;
  problems: Array<{
    problem_id: number;
    code: string;
    label: string;
    note?: string | null;
  }>;
  problem_options: Array<{
    id: number;
    code: string;
    label: string;
    sort_order: number;
  }>;
}

export async function fetchBusinessSettings(
  businessId: string
): Promise<BusinessSettingsBundle> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/settings`,
    {
      headers: {
        ...authHeaders,
      },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function updateBusinessProblems(
  businessId: string,
  problems: string[],
  otherNote?: string | null
): Promise<{
  business_id: string;
  problems: Array<{
    problem_id: number;
    code: string;
    label: string;
    note?: string | null;
  }>;
}> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/problems`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        problems,
        other_note: otherNote ?? null,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}

export async function deleteArchiveItem(
  businessId: string,
  contentId: string
): Promise<{ deleted_id: string; asset_deleted: boolean }> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(
    `${ORCHESTRATOR_BASE_URL}/api/v1/businesses/${encodeURIComponent(businessId)}/archives/${encodeURIComponent(contentId)}`,
    {
      method: "DELETE",
      headers: {
        ...authHeaders,
      },
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }
  return res.json();
}
