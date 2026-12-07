"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AgentAvatar } from "../katalog-agent/AgentAvatar";
import type { CatalogAgentDefinition } from "../katalog-agent/types";
import {
  formatTaskDateTime,
  TASK_ACTION_LABELS,
  TASK_STATUS_LABELS,
  type AgentTaskItem,
} from "./types";

interface TaskDetailDialogProps {
  task: AgentTaskItem | null;
  agentDef: CatalogAgentDefinition | null;
  deciding: boolean;
  onClose: () => void;
  onDecide: (taskId: string, decision: "approve" | "reject") => void;
}

const HIDDEN_SUMMARY_KEYS = new Set([
  "intent",
  "execution_result",
  "tool_calls",
  "raw_response",
  "run_id",
  "task_id",
  "agent_id",
  "agent_code",
  "business_id",
  "session_id",
]);

const PAYLOAD_KEY_LABELS: Record<string, string> = {
  type: "Jenis",
  txn_type: "Jenis Transaksi",
  amount: "Nominal",
  total: "Total",
  price: "Harga",
  unit_price: "Harga Satuan",
  sell_price: "Harga Jual",
  cost_price: "Harga Modal",
  category: "Kategori",
  category_name: "Kategori",
  description: "Keterangan",
  summary: "Ringkasan",
  note: "Catatan",
  notes: "Catatan",
  reason: "Alasan",
  title: "Judul",
  name: "Nama",
  product_name: "Nama Produk",
  item_name: "Nama Barang",
  sku: "Kode Barang",
  quantity: "Jumlah",
  qty: "Jumlah",
  stock: "Stok",
  min_stock: "Batas Minimum Stok",
  unit: "Satuan",
  transaction_date: "Tanggal Transaksi",
  date: "Tanggal",
  due_date: "Jatuh Tempo",
  customer_name: "Pelanggan",
  supplier_name: "Pemasok",
  platform: "Platform",
  channel: "Saluran",
  caption: "Teks Konten",
  message: "Pesan",
  reply: "Balasan",
  items: "Daftar Barang",
  mutations: "Perubahan Data",
  stock_mutations: "Perubahan Stok",
  created: "Ditambahkan",
  updated: "Diperbarui",
  deleted: "Dihapus",
  skipped: "Dilewati",
  needs_restock: "Perlu Tambah Stok",
  restock_items: "Barang Perlu Restok",
  status: "Status",
};

const VALUE_TRANSLATIONS: Record<string, string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  goods: "Produk (Barang)",
  service: "Jasa (Layanan)",
  direct_mutation: "Pembaruan Data Langsung",
  query: "Pemeriksaan Data",
  analysis: "Analisis Bisnis",
  approval: "Menunggu Persetujuan",
  create: "Tambah Data",
  update: "Ubah Data",
  delete: "Hapus Data",
  completed: "Selesai",
  failed: "Gagal",
  pending: "Menunggu",
};

const CURRENCY_KEYS = new Set([
  "amount",
  "total",
  "price",
  "unit_price",
  "sell_price",
  "cost_price",
  "subtotal",
]);

function formatPayloadLabel(key: string): string {
  if (PAYLOAD_KEY_LABELS[key]) return PAYLOAD_KEY_LABELS[key];
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).every(isEmptyValue);
  }
  return false;
}

function formatPayloadValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Ya" : "Tidak";
  if (typeof value === "number") {
    if (CURRENCY_KEYS.has(key)) return formatRupiah(value);
    return new Intl.NumberFormat("id-ID").format(value);
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return VALUE_TRANSLATIONS[normalized] ?? value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "Tidak ada";
    return value
      .map((item) => {
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          const label = rec.name ?? rec.product_name ?? rec.title ?? "Barang";
          const qty = rec.qty ?? rec.quantity;
          const unit = rec.unit ? ` ${String(rec.unit)}` : "";
          return qty !== undefined
            ? `${String(label)} (${String(qty)}${unit})`
            : String(label);
        }
        return String(item);
      })
      .join(", ");
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, v]) => !isEmptyValue(v)
    );
    if (entries.length === 0) return "Tidak ada";
    return entries
      .map(([k, v]) => `${formatPayloadLabel(k)}: ${formatPayloadValue(k, v)}`)
      .join(" · ");
  }
  return String(value);
}

export function TaskDetailDialog({
  task,
  agentDef,
  deciding,
  onClose,
  onDecide,
}: TaskDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (!task) {
      if (dlg.open) dlg.close();
      return;
    }

    if (!dlg.open) dlg.showModal();

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const scrollContainers = Array.from(
      document.querySelectorAll<HTMLElement>(".dashboard-main, .app-main")
    );
    const prevContainerOverflows = scrollContainers.map(
      (el) => el.style.overflow
    );

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    for (const el of scrollContainers) {
      el.style.overflow = "hidden";
    }

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      scrollContainers.forEach((el, idx) => {
        el.style.overflow = prevContainerOverflows[idx] ?? "";
      });
    };
  }, [task]);

  const payloadEntries = useMemo(() => {
    if (!task?.payload) return [];
    return Object.entries(task.payload).filter(
      ([k, v]) => !HIDDEN_SUMMARY_KEYS.has(k) && !isEmptyValue(v)
    );
  }, [task]);

  const hasRawPayload = Boolean(
    task?.payload && Object.keys(task.payload).length > 0
  );

  const colors: [string, string] = agentDef?.warna ?? ["#3b82f6", "#1e3a8a"];

  return (
    <dialog
      ref={dialogRef}
      className="dt-dialog"
      aria-labelledby="dt-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        setShowRawJson(false);
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          setShowRawJson(false);
          onClose();
        }
      }}
    >
      {task && (
        <div className="dt-dialog-body">
          <div className="dt-dialog-head">
            <div className="dt-dialog-agent">
              <div
                className="dt-task-avatar"
                style={
                  {
                    "--c1": colors[0],
                    "--c2": colors[1],
                  } as React.CSSProperties
                }
              >
                {agentDef && (
                  <AgentAvatar spec={agentDef.avatar} agentId={agentDef.id} />
                )}
              </div>
              <div>
                <div className="dt-task-meta-row">
                  <span className="dt-agent-tag">{task.agentName}</span>
                  <span className={`dt-status-badge dt-status-${task.status}`}>
                    {TASK_STATUS_LABELS[task.status]}
                  </span>
                </div>
                <h2
                  id="dt-dialog-title"
                  style={{ fontSize: "1.05rem", marginTop: "0.25rem" }}
                >
                  {task.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              className="dt-dialog-close"
              aria-label="Tutup detail tugas"
              onClick={() => {
                setShowRawJson(false);
                onClose();
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>

          <div className="dt-dialog-kv">
            <div>
              <span>Jenis Aksi</span>
              <strong>{TASK_ACTION_LABELS[task.action]}</strong>
            </div>
            <div>
              <span>Mode Eksekusi</span>
              <strong>
                {task.requiresApproval ? "Perlu Persetujuan" : "Otomatis"}
              </strong>
            </div>
            <div>
              <span>Dibuat</span>
              <strong>{formatTaskDateTime(task.createdAt)}</strong>
            </div>
            <div>
              <span>Selesai / Diputuskan</span>
              <strong>
                {formatTaskDateTime(task.completedAt || task.decidedAt)}
              </strong>
            </div>
          </div>

          {task.resultSummary && (
            <div className="dt-dialog-section">
              <h3>Ringkasan Hasil</h3>
              <p style={{ fontSize: "0.86rem", lineHeight: 1.55 }}>
                {task.resultSummary}
              </p>
            </div>
          )}

          {task.errorMessage && (
            <div className="dt-dialog-section">
              <h3>Catatan Kendala</h3>
              <p className="dt-task-error">{task.errorMessage}</p>
            </div>
          )}

          {(payloadEntries.length > 0 || hasRawPayload) && (
            <div className="dt-dialog-section">
              <div className="dt-dialog-section-head">
                <h3>Rincian Data Tugas</h3>
                {hasRawPayload && (
                  <button
                    type="button"
                    className="dt-tech-toggle"
                    onClick={() => setShowRawJson((prev) => !prev)}
                  >
                    {showRawJson ? "Tampilan ringkas" : "Lihat detail teknis"}
                  </button>
                )}
              </div>

              {showRawJson ? (
                <pre className="dt-dialog-pre">
                  {JSON.stringify(task.payload, null, 2)}
                </pre>
              ) : payloadEntries.length > 0 ? (
                <dl className="dt-payload-list">
                  {payloadEntries.map(([key, value]) => (
                    <div key={key} className="dt-payload-row">
                      <dt>{formatPayloadLabel(key)}</dt>
                      <dd>{formatPayloadValue(key, value)}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                  Tidak ada rincian tambahan.
                </p>
              )}
            </div>
          )}

          <div className="dt-dialog-actions">
            {task.status === "awaiting_approval" && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={deciding}
                  onClick={() => onDecide(task.id, "approve")}
                >
                  {deciding ? "Memproses..." : "Setujui Tugas"}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={deciding}
                  onClick={() => onDecide(task.id, "reject")}
                >
                  Tolak
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-glass"
              onClick={() => {
                setShowRawJson(false);
                onClose();
              }}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
