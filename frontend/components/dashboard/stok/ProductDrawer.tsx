"use client";

import { useEffect, useState } from "react";
import { useBackdropClose } from "@/lib/useBackdropClose";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  generateAutoSku,
  GOODS_UNITS,
  isProductLowStock,
  isProductOutOfStock,
  type ProductRow,
} from "./types";

export type ProductDrawerMode = "view" | "edit" | "create";

const MIN_PRODUCT_PRICE = 100;
const MAX_PRODUCT_PRICE = 1_000_000_000;
const MAX_STOCK_QTY = 1_000_000;

function sanitizeDigitsOnly(raw: string): string {
  return raw.replace(/\D+/g, "");
}

function clampNumericInput(raw: string, max: number): string {
  const digits = sanitizeDigitsOnly(raw);
  if (!digits) return "";
  const num = Number(digits);
  if (!Number.isFinite(num)) return String(max);
  return num > max ? String(max) : digits;
}

function blockNonDigitKey(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const allowed = [
    "Backspace",
    "Delete",
    "Tab",
    "Escape",
    "Enter",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Home",
    "End",
  ];
  if (allowed.includes(e.key)) return;
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault();
  }
}

export interface ProductFormPayload {
  item_type: "goods";
  name: string;
  sku: string | null;
  unit: string;
  price: number;
  cost_price: number | null;
  stock_qty: number;
  min_stock: number;
}

interface ProductDrawerProps {
  open: boolean;
  mode: ProductDrawerMode;
  editing: ProductRow | null;
  existingSkus: string[];
  saving: boolean;
  onClose: () => void;
  onSwitchToEdit: () => void;
  onRequestDelete: (product: ProductRow) => void;
  onSubmit: (payload: ProductFormPayload) => Promise<void>;
}

export function ProductDrawer({
  open,
  mode,
  editing,
  existingSkus,
  saving,
  onClose,
  onSwitchToEdit,
  onRequestDelete,
  onSubmit,
}: ProductDrawerProps) {
  const [name, setName] = useState(editing?.name ?? "");
  const [unit, setUnit] = useState(editing?.unit ?? "pcs");
  const [price, setPrice] = useState(
    editing ? String(Math.round(Number(editing.price) || 0)) : ""
  );
  const [costPrice, setCostPrice] = useState(
    editing?.cost_price !== null && editing?.cost_price !== undefined
      ? String(Math.round(Number(editing.cost_price) || 0))
      : ""
  );
  const [stockQty, setStockQty] = useState(
    editing?.stock_qty !== null && editing?.stock_qty !== undefined
      ? String(editing.stock_qty)
      : "0"
  );
  const [minStock, setMinStock] = useState(
    editing?.min_stock !== null && editing?.min_stock !== undefined
      ? String(editing.min_stock)
      : "5"
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setFormError("Nama barang wajib diisi.");
      return;
    }

    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < MIN_PRODUCT_PRICE) {
      setFormError("Harga jual minimal Rp 100.");
      return;
    }
    if (parsedPrice > MAX_PRODUCT_PRICE) {
      setFormError("Harga jual maksimal Rp 1.000.000.000 (1 miliar).");
      return;
    }

    const parsedCost = costPrice.trim() === "" ? null : Number(costPrice);
    if (
      parsedCost !== null &&
      (!Number.isFinite(parsedCost) ||
        parsedCost < 0 ||
        parsedCost > MAX_PRODUCT_PRICE)
    ) {
      setFormError(
        "Harga modal (HPP) harus antara Rp 0 hingga Rp 1.000.000.000."
      );
      return;
    }

    const parsedStock = stockQty.trim() === "" ? 0 : Number(stockQty);
    const parsedMin = minStock.trim() === "" ? 0 : Number(minStock);

    if (
      !Number.isFinite(parsedStock) ||
      parsedStock < 0 ||
      parsedStock > MAX_STOCK_QTY
    ) {
      setFormError("Jumlah stok harus antara 0 hingga 1.000.000.");
      return;
    }
    if (
      !Number.isFinite(parsedMin) ||
      parsedMin < 0 ||
      parsedMin > MAX_STOCK_QTY
    ) {
      setFormError("Batas minimum stok harus antara 0 hingga 1.000.000.");
      return;
    }

    try {
      const resolvedSku =
        editing?.sku?.trim() || generateAutoSku(cleanName, existingSkus);

      await onSubmit({
        item_type: "goods",
        name: cleanName,
        sku: resolvedSku,
        unit: unit.trim() || "pcs",
        price: parsedPrice,
        cost_price: parsedCost,
        stock_qty: parsedStock,
        min_stock: parsedMin,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan data barang."
      );
    }
  };

  const isView = mode === "view" && Boolean(editing);
  const numericPrice = Number(price) || 0;
  const numericCost = costPrice.trim() === "" ? null : Number(costPrice) || 0;
  const estMargin = numericCost !== null ? numericPrice - numericCost : null;

  const viewOutOfStock = editing ? isProductOutOfStock(editing) : false;
  const viewLowStock = editing ? isProductLowStock(editing) : false;
  const viewMargin =
    editing && editing.cost_price !== null
      ? Number(editing.price) - Number(editing.cost_price)
      : null;

  const unitOptions = GOODS_UNITS.includes(unit as never)
    ? GOODS_UNITS
    : [unit, ...GOODS_UNITS];

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(
    onClose,
    !saving
  );

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="stok-drawer-title"
      hidden={!open}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
    >
      <aside className="drawer-panel stok-drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 id="stok-drawer-title" className="panel-title">
              {isView
                ? "Detail Barang & Stok"
                : mode === "edit"
                  ? "Edit Barang"
                  : "Tambah Barang"}
            </h2>
            <p className="panel-caption">
              {isView
                ? "Informasi lengkap barang, harga, dan ketersediaan stok."
                : mode === "edit"
                  ? "Perbarui harga, batas minimum, atau jumlah stok barang."
                  : "Tambahkan barang baru ke inventaris stok usaha."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-glass btn-icon"
            aria-label="Tutup panel"
            disabled={saving}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {isView && editing ? (
          <>
            <div className="drawer-body">
              <div className="stok-hero-card">
                <div className="stok-hero-top">
                  <span className="stok-hero-label">{editing.name}</span>
                  {viewOutOfStock ? (
                    <span className="status-badge stok-badge-out">
                      Stok Habis
                    </span>
                  ) : viewLowStock ? (
                    <span className="status-badge stok-badge-warn">
                      Stok Menipis
                    </span>
                  ) : (
                    <span className="status-badge stok-badge-safe">
                      Stok Aman
                    </span>
                  )}
                </div>
                <div className="stok-hero-price">
                  {formatRupiah(Number(editing.price) || 0)}
                  <span
                    style={{
                      fontSize: "0.85rem",
                      fontWeight: 500,
                      color: "var(--ink-muted)",
                      marginLeft: "0.35rem",
                    }}
                  >
                    / {editing.unit || "pcs"}
                  </span>
                </div>
              </div>

              <div className="stok-meta-card">
                <div className="stok-meta-item">
                  <span className="detail-label">SKU (Otomatis)</span>
                  <span className="detail-val mono-val">
                    {editing.sku || "-"}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Satuan</span>
                  <span className="detail-val">{editing.unit || "pcs"}</span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Stok Saat Ini</span>
                  <span
                    className={`detail-val${
                      viewOutOfStock
                        ? " stok-qty-low"
                        : viewLowStock
                          ? " stok-qty-warn"
                          : ""
                    }`}
                  >
                    {formatQty(editing.stock_qty)} {editing.unit || "pcs"}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Batas Minimum</span>
                  <span className="detail-val">
                    {formatQty(editing.min_stock)} {editing.unit || "pcs"}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Harga Modal (HPP)</span>
                  <span className="detail-val">
                    {editing.cost_price !== null
                      ? formatRupiah(Number(editing.cost_price))
                      : "-"}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Estimasi Margin</span>
                  <span className="detail-val">
                    {viewMargin !== null ? formatRupiah(viewMargin) : "-"}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Dibuat Pada</span>
                  <span className="detail-val">
                    {formatDateTime(editing.created_at)}
                  </span>
                </div>
                <div className="stok-meta-item">
                  <span className="detail-label">Diperbarui</span>
                  <span className="detail-val">
                    {formatDateTime(editing.updated_at)}
                  </span>
                </div>
              </div>
            </div>

            <div className="stok-drawer-footer">
              <button
                type="button"
                className="btn btn-danger-ghost"
                disabled={saving}
                onClick={() => onRequestDelete(editing)}
              >
                Hapus
              </button>
              <button
                type="button"
                className="btn btn-glass"
                disabled={saving}
                onClick={onClose}
              >
                Tutup
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={saving}
                onClick={onSwitchToEdit}
              >
                Edit Barang
              </button>
            </div>
          </>
        ) : (
          <form className="stok-drawer-form" onSubmit={handleSubmit}>
            <div className="drawer-body">
              {formError && (
                <div className="error-banner" role="alert">
                  <span>{formError}</span>
                </div>
              )}

              <div className="stok-hero-card">
                <div className="stok-hero-top">
                  <span className="stok-hero-label">Harga Jual Barang</span>
                  {estMargin !== null && (
                    <span className="stok-type-pill">
                      Margin: {formatRupiah(estMargin)}
                    </span>
                  )}
                </div>
                <div className="stok-hero-price">
                  {formatRupiah(numericPrice)}
                </div>
              </div>

              <div className="field">
                <label htmlFor="stok-name">Nama Barang</label>
                <input
                  id="stok-name"
                  type="text"
                  required
                  className="text-input"
                  placeholder="Contoh: Kopi Susu Aren / Tepung Terigu"
                  value={name}
                  disabled={saving}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="stok-unit">Satuan</label>
                <select
                  id="stok-unit"
                  className="select-input"
                  value={unit}
                  disabled={saving}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  {unitOptions.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stok-form-grid">
                <div className="field">
                  <label htmlFor="stok-price">Harga Jual (Rp)</label>
                  <input
                    id="stok-price"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    className="text-input"
                    placeholder="Contoh: 18000"
                    value={price}
                    disabled={saving}
                    onKeyDown={blockNonDigitKey}
                    onChange={(e) =>
                      setPrice(clampNumericInput(e.target.value, MAX_PRODUCT_PRICE))
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="stok-cost">Harga Modal / HPP (Rp)</label>
                  <input
                    id="stok-cost"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="text-input"
                    placeholder="Opsional"
                    value={costPrice}
                    disabled={saving}
                    onKeyDown={blockNonDigitKey}
                    onChange={(e) =>
                      setCostPrice(
                        clampNumericInput(e.target.value, MAX_PRODUCT_PRICE)
                      )
                    }
                  />
                </div>
              </div>
              <span className="keu-field-hint" style={{ marginTop: "-0.4rem" }}>
                Min. Rp 100 · Maks. Rp 1M (angka saja)
              </span>

              <div className="stok-form-grid is-compact-2col">
                <div className="field">
                  <label htmlFor="stok-qty">Stok Saat Ini</label>
                  <input
                    id="stok-qty"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    className="text-input"
                    value={stockQty}
                    disabled={saving}
                    onKeyDown={blockNonDigitKey}
                    onChange={(e) =>
                      setStockQty(clampNumericInput(e.target.value, MAX_STOCK_QTY))
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="stok-min">Batas Minimum Stok</label>
                  <input
                    id="stok-min"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    className="text-input"
                    value={minStock}
                    disabled={saving}
                    onKeyDown={blockNonDigitKey}
                    onChange={(e) =>
                      setMinStock(clampNumericInput(e.target.value, MAX_STOCK_QTY))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="stok-drawer-footer">
              <button
                type="button"
                className="btn btn-glass"
                disabled={saving}
                onClick={onClose}
              >
                Batal
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                disabled={saving}
              >
                {saving
                  ? "Menyimpan…"
                  : mode === "edit"
                    ? "Simpan Perubahan"
                    : "Simpan Barang"}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
