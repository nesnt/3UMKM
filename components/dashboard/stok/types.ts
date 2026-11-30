import type { Tables } from "@/lib/supabase";

export type ProductRow = Tables<"products">;

export type StockStatusFilter = "all" | "safe" | "low" | "out";
export type StokSortKey =
  | "updated_desc"
  | "stock_asc"
  | "name_asc"
  | "price_desc";

export const GOODS_UNITS = [
  "pcs",
  "cup",
  "porsi",
  "bungkus",
  "pack",
  "pouch",
  "botol",
  "kotak",
  "box",
  "lusin",
  "gram",
  "kg",
  "liter",
  "ml",
  "meter",
  "roll",
  "paket",
] as const;

export function formatRupiah(value: number): string {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(abs);
  return value < 0 ? `-${formatted}` : formatted;
}

export function formatQty(value: number | null | undefined): string {
  if (value === null || value === undefined) return "0";
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function isProductOutOfStock(product: ProductRow): boolean {
  return (Number(product.stock_qty) || 0) <= 0;
}

export function isProductLowStock(product: ProductRow): boolean {
  if (isProductOutOfStock(product)) return true;
  if (product.is_low_stock) return true;
  const qty = Number(product.stock_qty) || 0;
  const min = Number(product.min_stock) || 0;
  return min > 0 && qty < min;
}
