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
