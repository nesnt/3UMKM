"use client";

import { useEffect, useState } from "react";
import type { ClarificationFormPayload } from "@/lib/orchestrator/types";
import { useBackdropClose } from "@/lib/useBackdropClose";
import { useOrchestrator } from "./OrchestratorContext";
import "./clarification-modal.css";

const MIN_TXN_AMOUNT = 1_000;
const MAX_TXN_AMOUNT = 1_000_000_000;
const MIN_PRODUCT_PRICE = 100;
const MAX_PRODUCT_PRICE = 1_000_000_000;
const MAX_STOCK_QTY = 1_000_000;

const UNIT_OPTIONS = [
  "pcs",
  "porsi",
  "cup",
  "bungkus",
  "botol",
  "kg",
  "gram",
  "liter",
  "ml",
] as const;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ClarificationModal() {
  const {
    clarificationPrompt,
    closeClarificationModal,
    markClarificationSubmitted,
    submitCommand,
    isRunning,
  } = useOrchestrator();

  if (!clarificationPrompt?.form) return null;

  const modalKey = `${clarificationPrompt.missionId}-${clarificationPrompt.form.kind}-${clarificationPrompt.form.action}-${JSON.stringify(clarificationPrompt.form.prefill ?? {})}`;

  return (
    <ClarificationModalBody
      key={modalKey}
      missionId={clarificationPrompt.missionId}
      form={clarificationPrompt.form}
      closeClarificationModal={closeClarificationModal}
      markClarificationSubmitted={markClarificationSubmitted}
      submitCommand={submitCommand}
      isRunning={isRunning}
    />
  );
}

function ClarificationModalBody({
  missionId,
  form,
  closeClarificationModal,
  markClarificationSubmitted,
  submitCommand,
  isRunning,
}: {
  missionId: string;
  form: ClarificationFormPayload;
  closeClarificationModal: () => void;
  markClarificationSubmitted: (missionId: string) => void;
  submitCommand: (command: string) => Promise<{ status?: string } | null>;
  isRunning: boolean;
}) {
  const p = form.prefill || {};

  // Stok fields
  const [productName, setProductName] = useState(() =>
    form.kind === "stok" ? String(p.product_name ?? "") : ""
  );
  const [newName, setNewName] = useState(() =>
    form.kind === "stok" ? String(p.new_name ?? "") : ""
  );
  const [price, setPrice] = useState(() =>
    form.kind === "stok" && p.price != null && Number(p.price) > 0
      ? String(p.price)
      : ""
  );
  const [costPrice, setCostPrice] = useState(() =>
    form.kind === "stok" && p.cost_price != null && Number(p.cost_price) >= 0
      ? String(p.cost_price)
      : ""
  );
  const [stockQty, setStockQty] = useState(() =>
    form.kind === "stok" && p.stock_qty != null && Number(p.stock_qty) >= 0
      ? String(p.stock_qty)
      : ""
  );
  const [minStock, setMinStock] = useState(() =>
    form.kind === "stok" && p.min_stock != null && Number(p.min_stock) >= 0
      ? String(p.min_stock)
      : ""
  );
  const [quantityDelta, setQuantityDelta] = useState(() =>
    form.kind === "stok" &&
    p.quantity_delta != null &&
    Number(p.quantity_delta) > 0
      ? String(p.quantity_delta)
      : ""
  );
  const [unit, setUnit] = useState(() =>
    form.kind === "stok" ? String(p.unit || "pcs") : "pcs"
  );

  // Keuangan fields
  const [txnType, setTxnType] = useState<"income" | "expense">(() =>
    form.kind !== "stok" && p.transaction_type === "income"
      ? "income"
      : "expense"
  );
  const [totalAmount, setTotalAmount] = useState(() =>
    form.kind !== "stok" &&
    p.total_amount != null &&
    Number(p.total_amount) > 0
      ? String(p.total_amount)
      : ""
  );
  const [description, setDescription] = useState(() =>
    form.kind !== "stok" ? String(p.description ?? "") : ""
  );
  const [transactionDate, setTransactionDate] = useState(() =>
    form.kind !== "stok" ? String(p.transaction_date || todayIso()) : todayIso()
  );

  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isRunning) {
        closeClarificationModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRunning, closeClarificationModal]);

  const isStok = form.kind === "stok";
  const action = form.action;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let chatText = "";

    if (isStok) {
      const cleanName = productName.trim();
      if (!cleanName) {
        setFormError("Nama barang wajib diisi.");
        return;
      }

      if (action === "create_product") {
        const parsedPrice = Number(price);
        if (!price.trim() || !Number.isFinite(parsedPrice) || parsedPrice < MIN_PRODUCT_PRICE) {
          setFormError("Harga jual minimal Rp 100.");
          return;
        }
        if (parsedPrice > MAX_PRODUCT_PRICE) {
          setFormError("Harga jual maksimal Rp 1.000.000.000.");
          return;
        }

        const parsedStock = Number(stockQty);
        if (stockQty.trim() === "" || !Number.isFinite(parsedStock) || parsedStock < 0 || parsedStock > MAX_STOCK_QTY) {
          setFormError("Jumlah stok awal harus antara 0 hingga 1.000.000.");
          return;
        }

        const parsedMin = Number(minStock);
        if (minStock.trim() === "" || !Number.isFinite(parsedMin) || parsedMin < 0 || parsedMin > MAX_STOCK_QTY) {
          setFormError("Batas minimum stok harus antara 0 hingga 1.000.000.");
          return;
        }

        const parsedCost = costPrice.trim() === "" ? null : Number(costPrice);
        if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0 || parsedCost > MAX_PRODUCT_PRICE)) {
          setFormError("Harga modal harus antara Rp 0 hingga Rp 1.000.000.000.");
          return;
        }

        chatText = `Tambahkan produk baru ${cleanName} harga jual Rp${parsedPrice} dengan stok awal ${parsedStock} ${unit} dan batas minimum stok ${parsedMin}`;
        if (parsedCost !== null) {
          chatText += `, harga modal Rp${parsedCost}`;
        }
      } else if (action === "add_stock" || action === "reduce_stock") {
        const parsedDelta = Number(quantityDelta);
        if (!quantityDelta.trim() || !Number.isFinite(parsedDelta) || parsedDelta <= 0 || parsedDelta > MAX_STOCK_QTY) {
          setFormError("Jumlah perubahan stok harus lebih dari 0 dan maksimal 1.000.000.");
          return;
        }
        chatText =
          action === "add_stock"
            ? `Tambah stok ${cleanName} sebanyak ${parsedDelta} ${unit}`
            : `Kurangi stok ${cleanName} sebanyak ${parsedDelta} ${unit}`;
      } else {
        const parts: string[] = [];
        if (newName.trim()) parts.push(`nama baru ${newName.trim()}`);
        if (price.trim()) {
          const p = Number(price);
          if (!Number.isFinite(p) || p < MIN_PRODUCT_PRICE || p > MAX_PRODUCT_PRICE) {
            setFormError("Harga jual harus antara Rp 100 hingga Rp 1.000.000.000.");
            return;
          }
          parts.push(`harga jual Rp${p}`);
        }
        if (stockQty.trim()) {
          const s = Number(stockQty);
          if (!Number.isFinite(s) || s < 0 || s > MAX_STOCK_QTY) {
            setFormError("Jumlah stok harus antara 0 hingga 1.000.000.");
            return;
          }
          parts.push(`stok ${s} ${unit}`);
        }
        if (minStock.trim()) {
          const m = Number(minStock);
          if (!Number.isFinite(m) || m < 0 || m > MAX_STOCK_QTY) {
            setFormError("Batas minimum stok harus antara 0 hingga 1.000.000.");
            return;
          }
          parts.push(`batas minimum ${m}`);
        }
        if (parts.length === 0) {
          setFormError("Isi minimal satu data yang ingin diperbarui.");
          return;
        }
        chatText = `Ubah data produk ${cleanName}: ${parts.join(", ")}`;
      }
    } else {
      const parsedAmount = Number(totalAmount);
      if (!totalAmount.trim() || !Number.isFinite(parsedAmount) || parsedAmount < MIN_TXN_AMOUNT) {
        setFormError("Nominal transaksi minimal Rp 1.000.");
        return;
      }
      if (parsedAmount > MAX_TXN_AMOUNT) {
        setFormError("Nominal transaksi maksimal Rp 1.000.000.000 (1 miliar).");
        return;
      }
      const cleanDesc = description.trim();
      if (!cleanDesc) {
        setFormError("Keterangan transaksi wajib diisi.");
        return;
      }
      const jenis = txnType === "income" ? "pemasukan" : "pengeluaran";
      chatText = `Catat ${jenis} sebesar Rp${parsedAmount} untuk ${cleanDesc}`;
      if (transactionDate.trim()) {
        chatText += ` pada tanggal ${transactionDate.trim()}`;
      }
    }

    closeClarificationModal();
    const res = await submitCommand(chatText);
    if (res && res.status !== "failed") {
      markClarificationSubmitted(missionId);
    }
  };

  const { onBackdropMouseDown, onBackdropClick } = useBackdropClose(
    closeClarificationModal,
    !isRunning
  );

  return (
    <div
      className="cm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cm-modal-title"
      onMouseDown={onBackdropMouseDown}
      onClick={onBackdropClick}
    >
      <div className="cm-card">
        <div className="cm-head">
          <div>
            <span className="cm-kicker">
              {isStok ? "Kelengkapan Data Stok" : "Kelengkapan Data Keuangan"}
            </span>
            <h2 id="cm-modal-title" className="cm-title">
              {isStok
                ? "Lengkapi Detail Barang"
                : "Lengkapi Detail Transaksi"}
            </h2>
          </div>
          <button
            type="button"
            className="cm-close"
            aria-label="Tutup modal"
            disabled={isRunning}
            onClick={closeClarificationModal}
          >
            ×
          </button>
        </div>

        {form.errors.length > 0 && (
          <div className="cm-alert" role="alert">
            <strong>Data belum lengkap:</strong>
            <ul>
              {form.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <form className="cm-form" onSubmit={(e) => void handleSubmit(e)}>
          {isStok ? (
            <>
              <label className="cm-field">
                <span>Nama Barang *</span>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Kue Pangsit"
                  required
                />
              </label>

              {(action === "add_stock" || action === "reduce_stock") ? (
                <div className="cm-grid-2">
                  <label className="cm-field">
                    <span>
                      {action === "add_stock"
                        ? "Jumlah Penambahan *"
                        : "Jumlah Pengurangan *"}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={MAX_STOCK_QTY}
                      value={quantityDelta}
                      onChange={(e) => setQuantityDelta(e.target.value)}
                      placeholder="Contoh: 10"
                      required
                    />
                  </label>
                  <label className="cm-field">
                    <span>Satuan</span>
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <>
                  {action === "update_product" && (
                    <label className="cm-field">
                      <span>Nama Baru (opsional)</span>
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Kosongkan jika tidak diubah"
                      />
                    </label>
                  )}

                  <div className="cm-grid-2">
                    <label className="cm-field">
                      <span>
                        Harga Jual (Rp){action === "create_product" ? " *" : ""}
                      </span>
                      <input
                        type="number"
                        min={MIN_PRODUCT_PRICE}
                        max={MAX_PRODUCT_PRICE}
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="Minimal 100"
                        required={action === "create_product"}
                      />
                    </label>
                    <label className="cm-field">
                      <span>Harga Modal / HPP (opsional)</span>
                      <input
                        type="number"
                        min={0}
                        max={MAX_PRODUCT_PRICE}
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                        placeholder="Contoh: 8000"
                      />
                    </label>
                  </div>

                  <div className="cm-grid-3">
                    <label className="cm-field">
                      <span>
                        Stok Awal{action === "create_product" ? " *" : ""}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={MAX_STOCK_QTY}
                        value={stockQty}
                        onChange={(e) => setStockQty(e.target.value)}
                        placeholder="Contoh: 20"
                        required={action === "create_product"}
                      />
                    </label>
                    <label className="cm-field">
                      <span>
                        Min. Stok{action === "create_product" ? " *" : ""}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={MAX_STOCK_QTY}
                        value={minStock}
                        onChange={(e) => setMinStock(e.target.value)}
                        placeholder="Contoh: 5"
                        required={action === "create_product"}
                      />
                    </label>
                    <label className="cm-field">
                      <span>Satuan</span>
                      <select
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                      >
                        {UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="cm-grid-2">
                <label className="cm-field">
                  <span>Jenis Transaksi *</span>
                  <select
                    value={txnType}
                    onChange={(e) =>
                      setTxnType(
                        e.target.value === "income" ? "income" : "expense"
                      )
                    }
                  >
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                  </select>
                </label>
                <label className="cm-field">
                  <span>Tanggal Transaksi</span>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                  />
                </label>
              </div>

              <label className="cm-field">
                <span>Nominal (Rp) *</span>
                <input
                  type="number"
                  min={MIN_TXN_AMOUNT}
                  max={MAX_TXN_AMOUNT}
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder="Minimal 1.000"
                  required
                />
              </label>

              <label className="cm-field">
                <span>Keterangan Transaksi *</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Beli kemasan plastik atau penjualan kopi"
                  required
                />
              </label>
            </>
          )}

          {formError && <p className="cm-error">{formError}</p>}

          <div className="cm-actions">
            <button
              type="button"
              className="cm-btn cm-btn-ghost"
              disabled={isRunning}
              onClick={closeClarificationModal}
            >
              Batal
            </button>
            <button
              type="submit"
              className="cm-btn cm-btn-primary"
              disabled={isRunning}
            >
              {isRunning ? "Mengirim..." : "Kirim ke Bima"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
