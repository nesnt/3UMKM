import type { Tables } from "@/lib/supabase";

export type ProductRow = Tables<"products">;
export type StockMovementRow = Tables<"stock_movements">;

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

/**
 * Menghasilkan kode SKU otomatis dari nama barang (mis. "Kopi Susu Aren" -> "KSA-001")
 * dan memastikan tidak bentrok dengan SKU yang sudah ada.
 */
export function generateAutoSku(name: string, existingSkus: string[]): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let prefix = "";
  if (words.length >= 3) {
    prefix = `${words[0]![0]}${words[1]![0]}${words[2]![0]}`;
  } else if (words.length === 2) {
    prefix = `${words[0]![0]}${words[1]!.slice(0, 2)}`;
  } else if (words.length === 1) {
    prefix = words[0]!.slice(0, 3);
  }
  prefix = prefix.padEnd(3, "X").slice(0, 3);

  const used = new Set(existingSkus.map((s) => s.toUpperCase()));
  for (let i = 1; i <= 999; i += 1) {
    const candidate = `${prefix}-${String(i).padStart(3, "0")}`;
    if (!used.has(candidate)) return candidate;
  }

  return `${prefix}-${Date.now().toString().slice(-4)}`;
}
