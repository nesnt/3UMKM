"use client";

import { useEffect, useState } from "react";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  GOODS_UNITS,
  isProductLowStock,
  isProductOutOfStock,
  type ProductRow,
} from "./types";

export type ProductDrawerMode = "view" | "edit" | "create";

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
  saving,
  onClose,
  onSwitchToEdit,
  onRequestDelete,
  onSubmit,
}: ProductDrawerProps) {
  const [name, setName] = useState(editing?.name ?? "");
  const [sku, setSku] = useState(editing?.sku ?? "");
  const [unit, setUnit] = useState(editing?.unit ?? "pcs");
  const [price, setPrice] = useState(editing ? String(editing.price) : "");
  const [costPrice, setCostPrice] = useState(
    editing?.cost_price !== null && editing?.cost_price !== undefined
      ? String(editing.cost_price)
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
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Harga jual harus berupa angka 0 atau lebih.");
      return;
    }

    const parsedCost = costPrice.trim() === "" ? null : Number(costPrice);
    if (
      parsedCost !== null &&
      (!Number.isFinite(parsedCost) || parsedCost < 0)
    ) {
      setFormError("Harga modal (HPP) tidak boleh negatif.");
      return;
    }

    const parsedStock = stockQty.trim() === "" ? 0 : Number(stockQty);
    const parsedMin = minStock.trim() === "" ? 0 : Number(minStock);

    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setFormError("Jumlah stok tidak boleh kurang dari 0.");
      return;
    }
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      setFormError("Batas minimum stok tidak boleh kurang dari 0.");
      return;
    }

    try {
      await onSubmit({
        item_type: "goods",
        name: cleanName,
        sku: sku.trim() || null,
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

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="stok-drawer-title"
      hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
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
                  <span className="detail-label">SKU / Kode Barang</span>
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

              <div className="stok-form-grid">
                <div className="field">
                  <label htmlFor="stok-sku">SKU / Kode (Opsional)</label>
                  <input
                    id="stok-sku"
                    type="text"
                    className="text-input"
                    placeholder="Contoh: KSA-001"
                    value={sku}
                    disabled={saving}
                    onChange={(e) => setSku(e.target.value)}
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
              </div>

              <div className="stok-form-grid">
                <div className="field">
                  <label htmlFor="stok-price">Harga Jual (Rp)</label>
                  <input
                    id="stok-price"
                    type="number"
                    min={0}
                    step="any"
                    required
                    className="text-input"
                    placeholder="Contoh: 18000"
                    value={price}
                    disabled={saving}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="stok-cost">Harga Modal / HPP (Rp)</label>
                  <input
                    id="stok-cost"
                    type="number"
                    min={0}
                    step="any"
                    className="text-input"
                    placeholder="Opsional"
                    value={costPrice}
                    disabled={saving}
                    onChange={(e) => setCostPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="stok-form-grid">
                <div className="field">
                  <label htmlFor="stok-qty">Stok Saat Ini</label>
                  <input
                    id="stok-qty"
                    type="number"
                    min={0}
                    step="any"
                    required
                    className="text-input"
                    value={stockQty}
                    disabled={saving}
                    onChange={(e) => setStockQty(e.target.value)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="stok-min">Batas Minimum Stok</label>
                  <input
                    id="stok-min"
                    type="number"
                    min={0}
                    step="any"
                    required
                    className="text-input"
                    value={minStock}
                    disabled={saving}
                    onChange={(e) => setMinStock(e.target.value)}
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
