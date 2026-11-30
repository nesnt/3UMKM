import type { Enums, Tables } from "@/lib/supabase";

export type TxnType = Enums<"txn_type">;
export type TransactionRow = Tables<"transactions">;
export type TransactionCategoryRow = Tables<"transaction_categories">;
export type TransactionItemRow = Tables<"transaction_items">;
export type ProductRow = Tables<"products">;

export interface TransactionWithMeta extends TransactionRow {
  category_name: string | null;
  items_count: number;
}

export type DateRangeFilter = "7d" | "30d" | "90d" | "all";
export type TypeFilter = "all" | TxnType;
export type KeuanganSortKey = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

export interface DailyPoint {
  date: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface TransactionItemDraft {
  product_id: string;
  quantity: number;
  unit_price: number;
}

export function formatRupiah(value: number): string {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(abs);
  return value < 0 ? `-${formatted}` : formatted;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return "-";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function formatChartDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(parsed);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getRangeStartDate(
  range: DateRangeFilter,
  todayIso: string | null
): string | null {
  if (range === "all" || !todayIso) return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  const d = new Date(`${todayIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() - (days - 1));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
