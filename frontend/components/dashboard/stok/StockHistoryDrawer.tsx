"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { useBackdropClose } from "@/lib/useBackdropClose";
import {
  formatDateTime,
  formatQty,
  isProductLowStock,
  isProductOutOfStock,
  type ProductRow,
  type StockMovementRow,
} from "./types";

interface StockHistoryDrawerProps {
  product: ProductRow | null;
  onClose: () => void;
}

type HistoryFilter = "all" | "in" | "out";

function getSourceLabel(source: string): string {
  switch (source) {
    case "sale":
      return "Penjualan";
    case "sale_void":
      return "Batal Jual";
    case "ai_agent":
      return "Otomatis AI";
    case "initial":
      return "Stok Awal";
    default:
      return "Manual";
  }
}

function getMovementBadge(m: StockMovementRow): {
  label: string;
  className: string;
} {
  if (m.movement_type === "initial") {
    return { label: "Stok Awal", className: "stok-badge-service" };
  }
  const change = Number(m.qty_change) || 0;
  if (change >= 0) {
    return { label: "Masuk", className: "stok-badge-safe" };
  }
  return { label: "Keluar", className: "stok-badge-out" };
}

export function StockHistoryDrawer({
  product,
  onClose,
}: StockHistoryDrawerProps) {
  const open = Boolean(product);
  const productId = product?.id ?? null;

  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [dateFilter, setDateFilter] = useState<string>("");

  const { minDateStr, maxDateStr } = useMemo(() => {
    const now = new Date();
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const minD = new Date(now);
    minD.setFullYear(minD.getFullYear() - 1);
    return { minDateStr: fmt(minD), maxDateStr: fmt(now) };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!productId) return;
    let active = true;

    const loadHistory = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("stock_movements")
          .select("*")
          .eq("product_id", productId)
          .order("created_at", { ascending: false })
          .limit(100);

        if (error) throw error;
        if (active) setRows(data ?? []);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memuat riwayat keluar–masuk stok."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadHistory();
    return () => {
      active = false;
    };
  }, [productId]);

  const dateFilteredRows = useMemo(() => {
    if (!dateFilter) return rows;
    return rows.filter((r) => {
      const d = new Date(r.created_at);
      if (Number.isNaN(d.getTime())) return false;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return key === dateFilter;
    });
  }, [dateFilter, rows]);

  const stats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    dateFilteredRows.forEach((r) => {
      const ch = Number(r.qty_change) || 0;
      if (ch > 0) totalIn += ch;
      else if (ch < 0) totalOut += Math.abs(ch);
    });
    return { totalIn, totalOut };
  }, [dateFilteredRows]);

  const filteredRows = useMemo(() => {
    if (filter === "in") return dateFilteredRows.filter((r) => (Number(r.qty_change) || 0) > 0);
    if (filter === "out") return dateFilteredRows.filter((r) => (Number(r.qty_change) || 0) < 0);
    return dateFilteredRows;
  }, [dateFilteredRows, filter]);

  const outOfStock = product ? isProductOutOfStock(product) : false;
  const lowStock = product ? isProductLowStock(product) : false;
  const unit = product?.unit || "pcs";

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(onClose);

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="stok-history-title"
      hidden={!open}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
    >
      <aside className="drawer-panel stok-drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 id="stok-history-title" className="panel-title">
              Riwayat Keluar–Masuk Stok
            </h2>
            <p className="panel-caption">
              {product
                ? `${product.name}${product.sku ? ` · SKU: ${product.sku}` : ""}`
                : "Catatan lengkap setiap perubahan stok barang."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-glass btn-icon"
            aria-label="Tutup panel riwayat"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="drawer-body">
          {product && (
            <div className="stok-hero-card">
              <div className="stok-hero-top">
                <span className="stok-hero-label">Stok Tersedia Saat Ini</span>
                {outOfStock ? (
                  <span className="status-badge stok-badge-out">Stok Habis</span>
                ) : lowStock ? (
                  <span className="status-badge stok-badge-warn">
                    Stok Menipis
                  </span>
                ) : (
                  <span className="status-badge stok-badge-safe">Stok Aman</span>
                )}
              </div>
              <div className="stok-hero-price">
                {formatQty(product.stock_qty)}{" "}
                <span
                  style={{
                    fontSize: "0.9rem",
                    fontWeight: 500,
                    color: "var(--ink-muted)",
                  }}
                >
                  {unit}
                </span>
              </div>
              <div className="stok-history-stats">
                <span className="stok-history-stat-in">
                  Total Masuk: +{formatQty(stats.totalIn)} {unit}
                </span>
                <span className="stok-history-stat-out">
                  Total Keluar: -{formatQty(stats.totalOut)} {unit}
                </span>
              </div>
            </div>
          )}

          <div
            className="stok-history-filters"
            role="group"
            aria-label="Filter riwayat stok"
            style={{ flexWrap: "wrap", alignItems: "center" }}
          >
            {(
              [
                ["all", "Semua"],
                ["in", "Masuk (+)"],
                ["out", "Keluar (-)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="filter-pill"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
            <input
              type="date"
              aria-label="Filter tanggal riwayat stok"
              className="text-input"
              min={minDateStr}
              max={maxDateStr}
              value={dateFilter}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) {
                  setDateFilter("");
                  return;
                }
                if (v > maxDateStr) setDateFilter(maxDateStr);
                else if (v < minDateStr) setDateFilter(minDateStr);
                else setDateFilter(v);
              }}
              style={{
                width: "auto",
                minHeight: "32px",
                padding: "0.25rem 0.6rem",
                fontSize: "0.8rem",
                marginLeft: "auto",
              }}
            />
            {dateFilter ? (
              <button
                type="button"
                className="filter-pill"
                onClick={() => setDateFilter("")}
              >
                Reset
              </button>
            ) : null}
          </div>

          {errorMsg && (
            <div className="error-banner" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="stok-history-list">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={`hsk-${idx}`} className="stok-history-item">
                  <span className="skeleton-line" style={{ width: "45%" }} />
                  <span className="skeleton-line" style={{ width: "85%" }} />
                </div>
              ))}
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="stok-history-empty">
              <p className="stok-history-empty-title">
                Belum ada riwayat stok
              </p>
              <p className="stok-history-empty-desc">
                {filter === "all"
                  ? "Setiap penambahan stok, penjualan di Keuangan, atau pembaruan AI Agent akan tercatat otomatis di sini."
                  : "Tidak ada catatan mutasi untuk filter ini."}
              </p>
            </div>
          ) : (
            <ul className="stok-history-list">
              {filteredRows.map((m) => {
                const badge = getMovementBadge(m);
                const change = Number(m.qty_change) || 0;
                const rowUnit = m.unit || unit;
                const isAi = m.source === "ai_agent";
                return (
                  <li key={m.id} className="stok-history-item">
                    <div className="stok-history-item-top">
                      <div className="stok-history-badges">
                        <span className={`status-badge ${badge.className}`}>
                          {badge.label}
                        </span>
                        <span
                          className={`stok-history-source${isAi ? " is-ai" : ""}`}
                        >
                          {getSourceLabel(m.source)}
                        </span>
                      </div>
                      <span
                        className={`stok-history-delta ${
                          change >= 0 ? "is-in" : "is-out"
                        }`}
                      >
                        {change > 0 ? "+" : ""}
                        {formatQty(change)} {rowUnit}
                      </span>
                    </div>

                    <p className="stok-history-note">
                      {m.note || "Perubahan stok barang"}
                    </p>

                    <div className="stok-history-item-foot">
                      <span className="stok-history-flow">
                        {formatQty(m.qty_before)} → {formatQty(m.qty_after)}{" "}
                        {rowUnit}
                      </span>
                      <span className="stok-history-time">
                        {formatDateTime(m.created_at)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="stok-drawer-footer">
          <button
            type="button"
            className="btn btn-glass"
            style={{ width: "100%" }}
            onClick={onClose}
          >
            Tutup
          </button>
        </div>
      </aside>
    </div>
  );
}
