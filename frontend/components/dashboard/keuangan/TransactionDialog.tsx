"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { useBackdropClose } from "@/lib/useBackdropClose";
import {
  formatRupiah,
  formatShortDate,
  type ProductRow,
  type TransactionCategoryRow,
  type TransactionItemDraft,
  type TransactionWithMeta,
  type TxnType,
} from "./types";

export type TransactionDrawerMode = "view" | "edit" | "create";

const MIN_TXN_AMOUNT = 1000;
const MAX_TXN_AMOUNT = 1_000_000_000;

function shiftIsoDate(
  baseIso: string,
  offset: { years?: number; days?: number }
): string {
  const parts = baseIso.split("-").map(Number);
  const d =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0]!, parts[1]! - 1, parts[2]!)
      : new Date();
  if (offset.years) d.setFullYear(d.getFullYear() + offset.years);
  if (offset.days) d.setDate(d.getDate() + offset.days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function sanitizeDigitsOnly(raw: string): string {
  return raw.replace(/\D+/g, "");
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

interface TransactionItemDetail {
  id: string;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
}

interface TransactionDialogProps {
  open: boolean;
  mode: TransactionDrawerMode;
  editing: TransactionWithMeta | null;
  defaultDate: string;
  categories: TransactionCategoryRow[];
  products: ProductRow[];
  saving: boolean;
  onClose: () => void;
  onSwitchToEdit: () => void;
  onRequestDelete: (txn: TransactionWithMeta) => void;
  onSubmit: (payload: {
    type: TxnType;
    category_id: number | null;
    amount: number;
    description: string;
    transaction_date: string;
    items: TransactionItemDraft[];
  }) => Promise<void>;
}

function formatDateTime(iso: string | null | undefined): string {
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

export function TransactionDialog({
  open,
  mode,
  editing,
  defaultDate,
  categories,
  products,
  saving,
  onClose,
  onSwitchToEdit,
  onRequestDelete,
  onSubmit,
}: TransactionDialogProps) {
  const firstIncomeCat = categories.find((c) => c.type === "income");
  const [type, setType] = useState<TxnType>(editing?.type ?? "income");
  const [categoryId, setCategoryId] = useState<string>(
    editing?.category_id
      ? String(editing.category_id)
      : firstIncomeCat
        ? String(firstIncomeCat.id)
        : ""
  );
  const [amount, setAmount] = useState<string>(
    editing ? String(Math.round(Number(editing.amount) || 0)) : ""
  );
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const [description, setDescription] = useState<string>(
    editing?.description ?? ""
  );
  const [transactionDate, setTransactionDate] = useState<string>(
    editing?.transaction_date ?? defaultDate
  );

  const minDateStr = useMemo(
    () => (defaultDate ? shiftIsoDate(defaultDate, { years: -1 }) : ""),
    [defaultDate]
  );
  const maxDateStr = useMemo(
    () => (defaultDate ? shiftIsoDate(defaultDate, { days: 7 }) : ""),
    [defaultDate]
  );
  const [items, setItems] = useState<TransactionItemDraft[]>([]);
  const [detailItems, setDetailItems] = useState<TransactionItemDetail[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    date?: string;
    amount?: string;
    description?: string;
  }>({});

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === "income"),
    [categories]
  );
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );
  const selectedCategory = useMemo(
    () => categories.find((c) => String(c.id) === categoryId) ?? null,
    [categories, categoryId]
  );
  const isSalesCategory = useMemo(() => {
    if (type !== "income") return false;
    if (!selectedCategory) return true;
    const name = selectedCategory.name.trim().toLowerCase();
    return (
      name.includes("penjualan") ||
      name.includes("jual") ||
      name.includes("omzet")
    );
  }, [type, selectedCategory]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  useEffect(() => {
    let active = true;
    const targetId = editing?.id;
    const hasItems = (editing?.items_count ?? 0) > 0;
    if (!open || mode !== "view" || !targetId || !hasItems) {
      return;
    }

    const loadItems = async () => {
      setLoadingItems(true);
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from("transaction_items")
          .select("id, product_id, quantity, unit_price")
          .eq("transaction_id", targetId);

        if (!active || !data) return;
        const productMap = new Map(products.map((p) => [p.id, p]));
        setDetailItems(
          data.map((row) => {
            const prod = productMap.get(row.product_id);
            return {
              id: row.id,
              product_name: prod?.name ?? "Produk",
              unit: prod?.unit ?? "pcs",
              quantity: Number(row.quantity) || 0,
              unit_price: Number(row.unit_price) || 0,
            };
          })
        );
      } finally {
        if (active) setLoadingItems(false);
      }
    };

    void loadItems();
    return () => {
      active = false;
    };
  }, [open, mode, editing?.id, editing?.items_count, products]);

  const handleTypeChange = (nextType: TxnType) => {
    setType(nextType);
    const match = categories.find((c) => c.type === nextType);
    setCategoryId(match ? String(match.id) : "");
    if (nextType === "expense") {
      setItems([]);
    }
  };

  const itemsTotal = useMemo(
    () => items.reduce((sum, it) => sum + it.quantity * it.unit_price, 0),
    [items]
  );

  const handleAddItem = () => {
    if (products.length === 0) return;
    const first = products[0]!;
    const nextItems = [
      ...items,
      {
        product_id: first.id,
        quantity: 1,
        unit_price: Number(first.price) || 0,
      },
    ];
    setItems(nextItems);
    const total = nextItems.reduce(
      (sum, it) => sum + it.quantity * it.unit_price,
      0
    );
    if (total > 0 && (!amountManuallyEdited || !amount || amount === "0")) {
      setAmount(String(total));
      setAmountManuallyEdited(false);
    }
  };

  const handleItemChange = (
    idx: number,
    patch: Partial<TransactionItemDraft>
  ) => {
    const nextItems = items.map((it, i) => {
      if (i !== idx) return it;
      const updated = { ...it, ...patch };
      if (patch.product_id) {
        const prod = products.find((p) => p.id === patch.product_id);
        if (prod) updated.unit_price = Number(prod.price) || 0;
      }
      return updated;
    });
    setItems(nextItems);
    const total = nextItems.reduce(
      (sum, it) => sum + it.quantity * it.unit_price,
      0
    );
    if (total > 0 && (!amountManuallyEdited || !amount || amount === "0")) {
      setAmount(String(total));
      setAmountManuallyEdited(false);
    }
  };

  const handleRemoveItem = (idx: number) => {
    const nextItems = items.filter((_, i) => i !== idx);
    setItems(nextItems);
    if (nextItems.length === 0) {
      setAmountManuallyEdited(false);
      return;
    }
    const total = nextItems.reduce(
      (sum, it) => sum + it.quantity * it.unit_price,
      0
    );
    if (!amountManuallyEdited && total > 0) {
      setAmount(String(total));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nextErrors: {
      date?: string;
      amount?: string;
      description?: string;
    } = {};

    if (!transactionDate) {
      nextErrors.date = "Tanggal transaksi wajib diisi.";
    } else if (
      (minDateStr && transactionDate < minDateStr) ||
      (maxDateStr && transactionDate > maxDateStr)
    ) {
      nextErrors.date = `Tanggal harus antara ${formatShortDate(minDateStr)} – ${formatShortDate(maxDateStr)}.`;
    }

    const parsedAmount = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsedAmount) || parsedAmount < MIN_TXN_AMOUNT) {
      nextErrors.amount = "Nominal transaksi minimal Rp 1.000.";
    } else if (parsedAmount > MAX_TXN_AMOUNT) {
      nextErrors.amount = "Nominal transaksi maksimal Rp 1.000.000.000 (1 miliar).";
    }

    const cleanDescription = description.trim();
    if (!cleanDescription) {
      nextErrors.description = "Deskripsi / catatan transaksi wajib diisi.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});

    try {
      await onSubmit({
        type,
        category_id: categoryId ? Number(categoryId) : null,
        amount: parsedAmount,
        description: cleanDescription,
        transaction_date: transactionDate,
        items: isSalesCategory && mode === "create" ? items : [],
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan transaksi."
      );
    }
  };

  const numericAmount = Number(amount) || 0;
  const isView = mode === "view" && Boolean(editing);

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(
    onClose,
    !saving
  );

  return (
    <div
      className={`drawer-backdrop${open ? " is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="txn-dialog-title"
      hidden={!open}
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
    >
      <aside className="drawer-panel keu-drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 id="txn-dialog-title" className="panel-title">
              {isView
                ? "Detail Transaksi"
                : mode === "edit"
                  ? "Edit Transaksi"
                  : "Tambah Transaksi"}
            </h2>
            <p className="panel-caption">
              {isView
                ? "Informasi lengkap transaksi keuangan usaha."
                : mode === "edit"
                  ? "Perbarui rincian transaksi keuangan usaha."
                  : "Catat pemasukan atau pengeluaran usaha ke Supabase."}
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
              <div className="keu-hero-card">
                <div className="keu-hero-top">
                  <span className="keu-preview-label">
                    {editing.type === "income"
                      ? "Pemasukan Usaha"
                      : "Pengeluaran Usaha"}
                  </span>
                  <span
                    className={`status-badge ${
                      editing.type === "income"
                        ? "keu-badge-income"
                        : "keu-badge-expense"
                    }`}
                  >
                    {editing.type === "income" ? "Pemasukan" : "Pengeluaran"}
                  </span>
                </div>
                <div
                  className={`keu-hero-amount ${
                    editing.type === "income"
                      ? "keu-text-income"
                      : "keu-text-expense"
                  }`}
                >
                  {editing.type === "income" ? "+" : "-"}
                  {formatRupiah(Number(editing.amount) || 0)}
                </div>
              </div>

              <div className="keu-meta-card">
                <div className="keu-meta-item">
                  <span className="detail-label">Tanggal Transaksi</span>
                  <span className="detail-val">
                    {formatShortDate(editing.transaction_date)}
                  </span>
                </div>
                <div className="keu-meta-item">
                  <span className="detail-label">Kategori</span>
                  <span className="detail-val">
                    {editing.category_name ?? "Tanpa kategori"}
                  </span>
                </div>
                <div className="keu-meta-item">
                  <span className="detail-label">Sumber Pencatatan</span>
                  <span className="detail-val">
                    <span
                      className={`keu-source-pill${editing.task_id ? " is-ai" : ""}`}
                    >
                      {editing.task_id ? "Otomatis AI" : "Manual"}
                    </span>
                  </span>
                </div>
                <div className="keu-meta-item">
                  <span className="detail-label">ID Transaksi</span>
                  <span className="detail-val mono-val">
                    {editing.id.slice(0, 8)}
                  </span>
                </div>
                <div className="keu-meta-item">
                  <span className="detail-label">Dibuat Pada</span>
                  <span className="detail-val">
                    {formatDateTime(editing.created_at)}
                  </span>
                </div>
                <div className="keu-meta-item">
                  <span className="detail-label">Terakhir Diperbarui</span>
                  <span className="detail-val">
                    {formatDateTime(editing.updated_at)}
                  </span>
                </div>
              </div>

              <div className="keu-detail-block">
                <span className="detail-label">Deskripsi / Catatan</span>
                <p className="keu-detail-desc">
                  {editing.description || "Tidak ada catatan tambahan."}
                </p>
              </div>

              {editing.items_count > 0 && (
                <div className="keu-items-box">
                  <div className="keu-items-head">
                    <span className="keu-items-title">
                      Item Produk Terjual ({editing.items_count})
                    </span>
                  </div>
                  {loadingItems ? (
                    <span className="skeleton-line" style={{ width: "100%" }} />
                  ) : (
                    <ul className="keu-detail-items">
                      {detailItems.map((it) => (
                        <li key={it.id} className="keu-detail-item-row">
                          <span>
                            {it.product_name} ({it.quantity} {it.unit})
                          </span>
                          <span className="mono-val">
                            {formatRupiah(it.quantity * it.unit_price)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="keu-drawer-footer">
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
                Edit Transaksi
              </button>
            </div>
          </>
        ) : (
          <form className="keu-drawer-form" onSubmit={handleSubmit} noValidate>
            <div className="drawer-body">
              {formError && (
                <div className="error-banner" role="alert">
                  <span>{formError}</span>
                </div>
              )}

              <div className="keu-hero-card">
                <div className="keu-hero-top">
                  <span className="keu-preview-label">
                    {type === "income"
                      ? "Total Pemasukan"
                      : "Total Pengeluaran"}
                  </span>
                  <span
                    className={`status-badge ${
                      type === "income"
                        ? "keu-badge-income"
                        : "keu-badge-expense"
                    }`}
                  >
                    {type === "income" ? "Pemasukan" : "Pengeluaran"}
                  </span>
                </div>
                <div
                  className={`keu-hero-amount ${
                    type === "income" ? "keu-text-income" : "keu-text-expense"
                  }`}
                >
                  {type === "income" ? "+" : "-"}
                  {formatRupiah(numericAmount)}
                </div>
              </div>

              <div className="field">
                <label>Tipe Transaksi</label>
                <div
                  className="segmented"
                  role="group"
                  aria-label="Pilih tipe transaksi"
                  style={{ width: "100%" }}
                >
                  <button
                    type="button"
                    className="seg-btn"
                    style={{ flex: 1 }}
                    aria-pressed={type === "income"}
                    disabled={
                      saving || Boolean(editing && editing.items_count > 0)
                    }
                    onClick={() => handleTypeChange("income")}
                  >
                    Pemasukan
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    style={{ flex: 1 }}
                    aria-pressed={type === "expense"}
                    disabled={
                      saving || Boolean(editing && editing.items_count > 0)
                    }
                    onClick={() => handleTypeChange("expense")}
                  >
                    Pengeluaran
                  </button>
                </div>
              </div>

              <div className="keu-form-grid">
                <div className="field">
                  <label htmlFor="txn-date">Tanggal</label>
                  <input
                    id="txn-date"
                    type="date"
                    required
                    min={minDateStr || undefined}
                    max={maxDateStr || undefined}
                    className={`text-input${fieldErrors.date ? " is-invalid" : ""}`}
                    aria-invalid={Boolean(fieldErrors.date)}
                    value={transactionDate}
                    disabled={saving}
                    onChange={(e) => {
                      setTransactionDate(e.target.value);
                      if (fieldErrors.date) {
                        setFieldErrors((prev) => ({ ...prev, date: undefined }));
                      }
                    }}
                  />
                  {fieldErrors.date && (
                    <span className="keu-field-error" role="alert">
                      {fieldErrors.date}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="txn-category">Kategori</label>
                  <select
                    id="txn-category"
                    className="select-input"
                    value={categoryId}
                    disabled={saving}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCategoryId(nextId);
                      const nextCat = categories.find((c) => String(c.id) === nextId);
                      const nextName = nextCat?.name.trim().toLowerCase() ?? "";
                      const nextIsSales =
                        !nextCat ||
                        nextName.includes("penjualan") ||
                        nextName.includes("jual") ||
                        nextName.includes("omzet");
                      if (!nextIsSales) setItems([]);
                    }}
                  >
                    <option value="">Tanpa kategori</option>
                    {type === "income" ? (
                      <>
                        {incomeCategories.length > 0 && (
                          <optgroup label="Pemasukan">
                            {incomeCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {expenseCategories.length > 0 && (
                          <optgroup label="Pengeluaran">
                            {expenseCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </>
                    ) : (
                      <>
                        {expenseCategories.length > 0 && (
                          <optgroup label="Pengeluaran">
                            {expenseCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {incomeCategories.length > 0 && (
                          <optgroup label="Pemasukan">
                            {incomeCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </>
                    )}
                  </select>
                </div>
              </div>

              {isSalesCategory && mode === "create" && products.length > 0 && (
                <div className="keu-items-box">
                  <div className="keu-items-head">
                    <div className="keu-items-head-copy">
                      <span className="keu-items-title">
                        Item Produk Terjual (Opsional)
                      </span>
                      <p className="keu-items-sub">
                        Otomatis memotong stok barang di modul Stok saat
                        disimpan.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="filter-pill keu-add-item-btn"
                      disabled={saving}
                      onClick={handleAddItem}
                    >
                      + Item
                    </button>
                  </div>

                  {items.length > 0 && (
                    <div className="keu-items-list">
                      {items.map((item, idx) => (
                        <div key={idx} className="keu-item-row">
                          <select
                            className="select-input"
                            aria-label="Pilih produk"
                            value={item.product_id}
                            disabled={saving}
                            onChange={(e) =>
                              handleItemChange(idx, {
                                product_id: e.target.value,
                              })
                            }
                          >
                            {products.map((prod) => (
                              <option key={prod.id} value={prod.id}>
                                {prod.name} (Stok: {prod.stock_qty ?? 0}{" "}
                                {prod.unit})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            className="text-input keu-qty-input"
                            aria-label="Jumlah"
                            value={item.quantity}
                            disabled={saving}
                            onChange={(e) =>
                              handleItemChange(idx, {
                                quantity: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                          />
                          <span className="keu-item-subtotal">
                            {formatRupiah(item.quantity * item.unit_price)}
                          </span>
                          <button
                            type="button"
                            className="row-action-btn"
                            aria-label="Hapus item"
                            disabled={saving}
                            onClick={() => handleRemoveItem(idx)}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="field">
                <label htmlFor="txn-amount">Nominal (Rp)</label>
                <input
                  id="txn-amount"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  className={`text-input${fieldErrors.amount ? " is-invalid" : ""}`}
                  aria-invalid={Boolean(fieldErrors.amount)}
                  placeholder="Contoh: 150000 (tanpa titik/koma)"
                  value={amount}
                  disabled={saving}
                  onKeyDown={blockNonDigitKey}
                  onChange={(e) => {
                    const digits = sanitizeDigitsOnly(e.target.value);
                    if (fieldErrors.amount) {
                      setFieldErrors((prev) => ({ ...prev, amount: undefined }));
                    }
                    if (!digits) {
                      setAmount("");
                      setAmountManuallyEdited(false);
                      return;
                    }
                    const num = Number(digits);
                    const capped = Math.min(num, MAX_TXN_AMOUNT);
                    setAmount(String(capped));
                    setAmountManuallyEdited(true);
                  }}
                />
                {fieldErrors.amount ? (
                  <span className="keu-field-error" role="alert">
                    {fieldErrors.amount}
                  </span>
                ) : (
                  <span className="keu-field-hint">
                    Min. Rp 1.000 · Maks. Rp 1M (angka saja)
                  </span>
                )}
                {items.length > 0 &&
                  itemsTotal > 0 &&
                  amountManuallyEdited &&
                  Number(amount) !== itemsTotal && (
                    <button
                      type="button"
                      className="filter-pill"
                      style={{ alignSelf: "flex-start", marginTop: "0.35rem" }}
                      onClick={() => {
                        setAmount(String(itemsTotal));
                        setAmountManuallyEdited(false);
                      }}
                    >
                      Sesuaikan dengan total item ({formatRupiah(itemsTotal)})
                    </button>
                  )}
              </div>

              <div className="field">
                <label htmlFor="txn-desc">Deskripsi / Catatan *</label>
                <textarea
                  id="txn-desc"
                  rows={4}
                  required
                  className={`text-input keu-textarea${fieldErrors.description ? " is-invalid" : ""}`}
                  aria-invalid={Boolean(fieldErrors.description)}
                  placeholder="Wajib diisi — contoh: Penjualan kopi susu 10 cup / Beli biji kopi"
                  value={description}
                  disabled={saving}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (fieldErrors.description) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        description: undefined,
                      }));
                    }
                  }}
                />
                {fieldErrors.description && (
                  <span className="keu-field-error" role="alert">
                    {fieldErrors.description}
                  </span>
                )}
              </div>
            </div>

            <div className="keu-drawer-footer">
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
                    : "Simpan Transaksi"}
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
