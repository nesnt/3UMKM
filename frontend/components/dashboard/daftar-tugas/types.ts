import type { Database } from "@/lib/supabase/database.types";

export type DbTaskStatus = Database["public"]["Enums"]["task_status"];
export type DbTaskAction = Database["public"]["Enums"]["task_action"];

export type TaskFilterTab =
  | "all"
  | "awaiting_approval"
  | "active"
  | "completed"
  | "failed";

export interface AgentTaskItem {
  id: string;
  agentId: number | null;
  agentCode: string;
  agentName: string;
  officeKey: string | null;
  title: string;
  action: DbTaskAction;
  status: DbTaskStatus;
  requiresApproval: boolean;
  resultSummary: string | null;
  errorMessage: string | null;
  payload: Record<string, unknown> | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  decidedAt: string | null;
  source: "supabase" | "live";
}

export const TASK_ACTION_LABELS: Record<DbTaskAction, string> = {
  create_transaction: "Catat Transaksi",
  update_transaction: "Ubah Transaksi",
  delete_transaction: "Hapus Transaksi",
  update_stock: "Kelola Stok",
  generate_content: "Buat Konten",
  send_report: "Kirim Laporan",
  other: "Tugas Lainnya",
};

export const TASK_STATUS_LABELS: Record<DbTaskStatus, string> = {
  awaiting_approval: "Menunggu Persetujuan",
  queued: "Dalam Antrean",
  in_progress: "Sedang Dikerjakan",
  completed: "Selesai",
  rejected: "Ditolak",
  failed: "Gagal",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidTaskUuid(id: string | null | undefined): boolean {
  return Boolean(id && UUID_REGEX.test(id));
}

export function isClarificationTask(
  task: Pick<AgentTaskItem, "payload">
): boolean {
  return Boolean(task.payload && task.payload.needs_clarification === true);
}

export function getTaskStatusDisplay(
  task: Pick<AgentTaskItem, "status" | "payload">
): { label: string; className: string } {
  if (isClarificationTask(task)) {
    return {
      label: "Perlu Kelengkapan Data",
      className: "dt-status-clarification",
    };
  }
  return {
    label: TASK_STATUS_LABELS[task.status],
    className: `dt-status-${task.status}`,
  };
}

export function formatTaskDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}
