"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDashboard } from "./DashboardContext";
import { TablePagination } from "./TablePagination";
import { downloadKeuanganExcel } from "./keuangan/exportExcel";
import {
  KeuanganChart,
  type KeuanganChartMode,
} from "./keuangan/KeuanganChart";
import {
  TransactionDialog,
  type TransactionDrawerMode,
} from "./keuangan/TransactionDialog";
import {
  formatChartDate,
  formatRupiah,
  formatShortDate,
  getRangeStartDate,
  getTodayIsoDate,
  type DailyPoint,
  type DateRangeFilter,
  type KeuanganSortKey,
  type ProductRow,
  type TransactionCategoryRow,
  type TransactionItemDraft,
  type TransactionWithMeta,
  type TxnType,
  type TypeFilter,
} from "./keuangan/types";
import "./keuangan/keuangan.css";

const SEG_COLORS = ["seg-prod", "seg-prev", "seg-stag", "seg-queue"] as const;

export function KeuanganContent() {
  const { business, authLoading, showToast, dataSyncTick } = useDashboard();
  const [transactions, setTransactions] = useState<TransactionWithMeta[]>([]);
  const [categories, setCategories] = useState<TransactionCategoryRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [range, setRange] = useState<DateRangeFilter>("30d");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<KeuanganSortKey>("date_desc");
  const [chartMode, setChartMode] = useState<KeuanganChartMode>("income");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal state & client-hydrated today date (safe for Next.js 16 prerender)
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<TransactionDrawerMode>("create");
  const [editing, setEditing] = useState<TransactionWithMeta | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransactionWithMeta | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [todayIso, setTodayIso] = useState<string | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setTodayIso(getTodayIsoDate());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const businessId = business?.id ?? null;

  const loadKeuanganRows = useCallback(async (targetBusinessId: string) => {
    const supabase = createClient();
    const [catsRes, txnsRes, itemsRes, prodsRes] = await Promise.all([
      supabase
        .from("transaction_categories")
        .select("*")
        .or(`business_id.is.null,business_id.eq.${targetBusinessId}`)
        .order("type")
        .order("id"),
      supabase
        .from("transactions")
        .select("*")
        .eq("business_id", targetBusinessId)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("transaction_items").select("transaction_id"),
      supabase
        .from("products")
        .select("*")
        .eq("business_id", targetBusinessId)
        .eq("item_type", "goods")
        .is("deleted_at", null)
        .order("name"),
    ]);

    if (catsRes.error) throw catsRes.error;
    if (txnsRes.error) throw txnsRes.error;
    if (prodsRes.error) throw prodsRes.error;

    const catList = catsRes.data ?? [];
    const catMap = new Map<number, string>();
    catList.forEach((c) => catMap.set(c.id, c.name));

    const itemCounts = new Map<string, number>();
    (itemsRes.data ?? []).forEach((it) => {
      itemCounts.set(
        it.transaction_id,
        (itemCounts.get(it.transaction_id) ?? 0) + 1
      );
    });

    const merged: TransactionWithMeta[] = (txnsRes.data ?? []).map((t) => ({
      ...t,
      category_name: t.category_id ? (catMap.get(t.category_id) ?? null) : null,
      items_count: itemCounts.get(t.id) ?? 0,
    }));

    return {
      categories: catList,
      transactions: merged,
      products: prodsRes.data ?? [],
    };
  }, []);

  const fetchKeuanganData = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await loadKeuanganRows(businessId);
      setCategories(result.categories);
      setTransactions(result.transactions);
      setProducts(result.products);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memuat data keuangan dari Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, loadKeuanganRows]);

  useEffect(() => {
    let active = true;

    const run = async () => {
      if (!businessId) {
        if (!authLoading && active) setLoading(false);
        return;
      }
      try {
        const result = await loadKeuanganRows(businessId);
        if (!active) return;
        setErrorMsg(null);
        setCategories(result.categories);
        setTransactions(result.transactions);
        setProducts(result.products);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memuat data keuangan dari Supabase."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [authLoading, businessId, dataSyncTick, loadKeuanganRows]);

  // Transactions filtered by date range (used for Reports + Chart + Table)
  const rangeTransactions = useMemo(() => {
    const start = getRangeStartDate(range, todayIso);
    if (!start) return transactions;
    return transactions.filter((t) => t.transaction_date >= start);
  }, [range, todayIso, transactions]);

  // Transactions filtered further by type, category, search, and sorted
  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rangeTransactions.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (
        categoryFilter !== "all" &&
        String(t.category_id ?? "") !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (t.description ?? "").toLowerCase().includes(q) ||
        (t.category_name ?? "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sort === "date_asc") {
        return a.transaction_date.localeCompare(b.transaction_date);
      }
      if (sort === "amount_desc") {
        return Number(b.amount) - Number(a.amount);
      }
      if (sort === "amount_asc") {
        return Number(a.amount) - Number(b.amount);
      }
      return (
        b.transaction_date.localeCompare(a.transaction_date) ||
        b.created_at.localeCompare(a.created_at)
      );
    });
  }, [categoryFilter, rangeTransactions, search, sort, typeFilter]);

  const paginatedTransactions = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, page, pageSize]);

  // F-20 Summary Metrics
  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    rangeTransactions.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") {
        totalIncome += amt;
        incomeCount += 1;
      } else {
        totalExpense += amt;
        expenseCount += 1;
      }
    });

    const netProfit = totalIncome - totalExpense;
    const margin =
      totalIncome > 0 ? Math.round((netProfit / totalIncome) * 100) : 0;
    const avgTxn =
      rangeTransactions.length > 0
        ? Math.round((totalIncome + totalExpense) / rangeTransactions.length)
        : 0;

    return {
      totalIncome,
      totalExpense,
      netProfit,
      margin,
      incomeCount,
      expenseCount,
      avgTxn,
    };
  }, [rangeTransactions]);

  // Daily chart points
  const dailyPoints: DailyPoint[] = useMemo(() => {
    const byDate = new Map<string, { income: number; expense: number }>();

    rangeTransactions.forEach((t) => {
      const cur = byDate.get(t.transaction_date) ?? { income: 0, expense: 0 };
      const amt = Number(t.amount) || 0;
      if (t.type === "income") cur.income += amt;
      else cur.expense += amt;
      byDate.set(t.transaction_date, cur);
    });

    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        label: formatChartDate(date),
        income: val.income,
        expense: val.expense,
        net: val.income - val.expense,
      }));
  }, [rangeTransactions]);

  // Top category allocation
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, { name: string; type: TxnType; total: number }>();
    let grandTotal = 0;

    rangeTransactions.forEach((t) => {
      const amt = Number(t.amount) || 0;
      grandTotal += amt;
      const key = `${t.type}:${t.category_name ?? "Lainnya"}`;
      const cur = totals.get(key) ?? {
        name: t.category_name ?? "Tanpa kategori",
        type: t.type,
        total: 0,
      };
      cur.total += amt;
      totals.set(key, cur);
    });

    const sorted = Array.from(totals.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 4)
      .map((item, idx) => ({
        ...item,
        pct: grandTotal > 0 ? Math.round((item.total / grandTotal) * 100) : 0,
        segClass: SEG_COLORS[idx % SEG_COLORS.length]!,
      }));

    return { items: sorted, grandTotal };
  }, [rangeTransactions]);

  // CRUD Handlers (F-19)
  const handleSaveTransaction = async (payload: {
    type: TxnType;
    category_id: number | null;
    amount: number;
    description: string;
    transaction_date: string;
    items: TransactionItemDraft[];
  }) => {
    if (!business?.id) return;
    setSaving(true);

    try {
      const supabase = createClient();

      if (editing) {
        const { error } = await supabase
          .from("transactions")
          .update({
            type: payload.type,
            category_id: payload.category_id,
            amount: payload.amount,
            description: payload.description || null,
            transaction_date: payload.transaction_date,
          })
          .eq("id", editing.id)
          .eq("business_id", business.id);

        if (error) throw error;
        showToast("Transaksi berhasil diperbarui.");
      } else {
        const { data: created, error } = await supabase
          .from("transactions")
          .insert({
            business_id: business.id,
            type: payload.type,
            category_id: payload.category_id,
            amount: payload.amount,
            description: payload.description || null,
            transaction_date: payload.transaction_date,
          })
          .select("id")
          .single();

        if (error || !created) {
          throw error ?? new Error("Gagal menambahkan transaksi.");
        }

        if (payload.type === "income" && payload.items.length > 0) {
          const itemRows = payload.items.map((it) => ({
            transaction_id: created.id,
            product_id: it.product_id,
            quantity: it.quantity,
            unit_price: it.unit_price,
          }));
          const { error: itemErr } = await supabase
            .from("transaction_items")
            .insert(itemRows);

          if (itemErr) {
            // Rollback transaksi jika item gagal (mis. stok tidak cukup / oversell)
            await supabase.from("transactions").delete().eq("id", created.id);
            throw new Error(
              itemErr.message.includes("stock_qty")
                ? "Stok produk tidak mencukupi untuk transaksi penjualan ini."
                : itemErr.message
            );
          }
        }

        showToast("Transaksi berhasil dicatat.");
      }

      setDialogOpen(false);
      setEditing(null);

      // Jika tanggal transaksi berada di luar periode filter aktif, otomatis perluas rentang agar langsung terlihat
      const activeStart = getRangeStartDate(range, todayIso);
      if (activeStart && payload.transaction_date < activeStart) {
        const start90 = getRangeStartDate("90d", todayIso);
        if (start90 && payload.transaction_date >= start90) {
          setRange("90d");
        } else {
          setRange("all");
        }
      }

      await fetchKeuanganData();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!business?.id || !deleteTarget) return;
    setDeleting(true);

    try {
      const supabase = createClient();
      if (deleteTarget.items_count > 0) {
        const { error: itemDelErr } = await supabase
          .from("transaction_items")
          .delete()
          .eq("transaction_id", deleteTarget.id);
        if (itemDelErr) throw itemDelErr;
      }

      const { error } = await supabase
        .from("transactions")
        .delete()
        .eq("id", deleteTarget.id)
        .eq("business_id", business.id);

      if (error) throw error;
      showToast("Transaksi dihapus.");
      if (editing?.id === deleteTarget.id) {
        setDialogOpen(false);
        setEditing(null);
      }
      setDeleteTarget(null);
      await fetchKeuanganData();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus transaksi."
      );
    } finally {
      setDeleting(false);
    }
  };

  const periodLabel =
    range === "all"
      ? "Semua Waktu"
      : range === "7d"
        ? "7 Hari Terakhir"
        : range === "30d"
          ? "30 Hari Terakhir"
          : "90 Hari Terakhir";

  // F-21 Export CSV (Terstruktur: Ringkasan + Kategori + Daftar Transaksi)
  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      showToast("Tidak ada transaksi untuk diekspor.");
      return;
    }

    const esc = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const exportedDate = todayIso ? formatShortDate(todayIso) : "-";
    const headers = [
      "No",
      "Tanggal",
      "Tipe",
      "Kategori",
      "Deskripsi",
      "Sumber",
      "Nominal (IDR)",
    ];
    const rows = filteredTransactions.map((t, idx) => [
      String(idx + 1),
      esc(t.transaction_date),
      esc(t.type === "income" ? "Pemasukan" : "Pengeluaran"),
      esc(t.category_name ?? "Tanpa kategori"),
      esc(t.description ?? "-"),
      esc(t.task_id ? "Otomatis AI" : "Manual"),
      String(Number(t.amount) || 0),
    ]);

    const catRows = categoryBreakdown.items.map((c) => [
      esc(c.name),
      esc(c.type === "income" ? "Pemasukan" : "Pengeluaran"),
      `${c.pct}%`,
      String(c.total),
    ]);

    const csvLines = [
      `LAPORAN KEUANGAN,${esc(business?.name ?? "3UMKM")}`,
      `Periode,${esc(periodLabel)}`,
      `Tanggal Ekspor,${esc(exportedDate)}`,
      "",
      "RINGKASAN EKSEKUTIF,Nilai",
      `Total Omzet (Pemasukan),${summary.totalIncome}`,
      `Total Pengeluaran,${summary.totalExpense}`,
      `Laba Bersih,${summary.netProfit}`,
      `Margin Keuntungan,${summary.margin}%`,
      `Jumlah Transaksi,${filteredTransactions.length}`,
      "",
      ...(catRows.length > 0
        ? [
            "PROPORSI KATEGORI,Tipe,Porsi,Total (IDR)",
            ...catRows.map((r) => r.join(",")),
            "",
          ]
        : []),
      "DAFTAR TRANSAKSI",
      headers.join(","),
      ...rows.map((r) => r.join(",")),
    ];

    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const slugName = (business?.name ?? "3umkm")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    link.download = `laporan-keuangan-${slugName}-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh.");
  };

  // F-21 Export Excel (.xlsx bertabel & berformat Rupiah)
  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportExcel = async () => {
    if (filteredTransactions.length === 0) {
      showToast("Tidak ada transaksi untuk diekspor.");
      return;
    }
    setExportingExcel(true);
    try {
      await downloadKeuanganExcel({
        businessName: business?.name ?? "3UMKM",
        periodLabel,
        exportedDate: todayIso ? formatShortDate(todayIso) : "-",
        rangeKey: range,
        summary,
        categories: categoryBreakdown.items,
        transactions: filteredTransactions,
      });
      showToast("Laporan Excel (.xlsx) berhasil diunduh.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal membuat file Excel."
      );
    } finally {
      setExportingExcel(false);
    }
  };

  // F-21 Export PDF (Print Dialog -> Save as PDF)
  const handleExportPdf = () => {
    window.print();
  };

  return (
    <>
      {/* Layout Khusus Print / Export PDF (Hanya muncul saat cetak / Save as PDF) */}
      <section className="keu-print-only" aria-hidden="true">
        <div className="keu-print-header">
          <div>
            <h2>Laporan Keuangan — {business?.name ?? "3UMKM"}</h2>
            <p>
              Periode: {periodLabel}
              {typeFilter !== "all"
                ? ` · Filter: ${typeFilter === "income" ? "Pemasukan" : "Pengeluaran"}`
                : ""}
            </p>
          </div>
          <div className="keu-print-meta">
            <div>Dicetak: {todayIso ? formatShortDate(todayIso) : "-"}</div>
            <div>Total: {filteredTransactions.length} transaksi</div>
          </div>
        </div>

        <div className="keu-print-kpis">
          <div className="keu-print-kpi">
            <span className="keu-print-kpi-label">Total Omzet (Pemasukan)</span>
            <span className="keu-print-kpi-val keu-print-in">
              {formatRupiah(summary.totalIncome)}
            </span>
            <span className="keu-print-kpi-sub">
              {summary.incomeCount} transaksi masuk
            </span>
          </div>
          <div className="keu-print-kpi">
            <span className="keu-print-kpi-label">Total Pengeluaran</span>
            <span className="keu-print-kpi-val keu-print-out">
              {formatRupiah(summary.totalExpense)}
            </span>
            <span className="keu-print-kpi-sub">
              {summary.expenseCount} transaksi keluar
            </span>
          </div>
          <div className="keu-print-kpi">
            <span className="keu-print-kpi-label">Laba Bersih</span>
            <span className="keu-print-kpi-val">
              {formatRupiah(summary.netProfit)}
            </span>
            <span className="keu-print-kpi-sub">Margin {summary.margin}%</span>
          </div>
          <div className="keu-print-kpi">
            <span className="keu-print-kpi-label">Rata-rata Transaksi</span>
            <span className="keu-print-kpi-val">
              {formatRupiah(summary.avgTxn)}
            </span>
            <span className="keu-print-kpi-sub">
              {rangeTransactions.length} total periode
            </span>
          </div>
        </div>

        <h3 className="keu-print-section-title">
          Grafik{" "}
          {chartMode === "income"
            ? "Pemasukan Harian"
            : chartMode === "expense"
              ? "Pengeluaran Harian"
              : "Laba Bersih Harian"}
        </h3>
        <div className="keu-print-chart-box">
          <KeuanganChart
            points={dailyPoints}
            mode={chartMode}
            variant="print"
          />
        </div>

        <h3 className="keu-print-section-title">Rincian Transaksi</h3>
        <table className="keu-print-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Tanggal</th>
              <th>Deskripsi</th>
              <th>Kategori</th>
              <th>Tipe</th>
              <th>Sumber</th>
              <th className="num">Nominal</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransactions.map((t, idx) => (
              <tr key={t.id}>
                <td>{idx + 1}</td>
                <td>{formatShortDate(t.transaction_date)}</td>
                <td>{t.description || t.category_name || "Transaksi"}</td>
                <td>{t.category_name ?? "Tanpa kategori"}</td>
                <td>{t.type === "income" ? "Pemasukan" : "Pengeluaran"}</td>
                <td>{t.task_id ? "Otomatis AI" : "Manual"}</td>
                <td
                  className={`num ${
                    t.type === "income" ? "keu-print-in" : "keu-print-out"
                  }`}
                >
                  {t.type === "income" ? "+" : "-"}
                  {formatRupiah(Number(t.amount) || 0)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6} className="num">
                Laba Bersih (Pemasukan − Pengeluaran)
              </td>
              <td className="num">{formatRupiah(summary.netProfit)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Toolbar: Periode + Export PDF/CSV + Tambah Transaksi */}
      <div className="workspace-toolbar">
        <div
          className="segmented"
          role="group"
          aria-label="Periode laporan keuangan"
        >
          {(
            [
              ["7d", "7 hari"],
              ["30d", "30 hari"],
              ["90d", "90 hari"],
              ["all", "Semua"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="seg-btn"
              aria-pressed={range === key}
              onClick={() => {
                setRange(key);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="keu-toolbar-actions">
          <button
            type="button"
            className="btn btn-glass"
            disabled={exportingExcel}
            onClick={() => void handleExportExcel()}
          >
            {exportingExcel ? "Menyiapkan…" : "Export Excel"}
          </button>
          <button
            type="button"
            className="btn btn-glass"
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="btn btn-glass"
            onClick={handleExportPdf}
          >
            Export PDF
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!business?.id}
            onClick={() => {
              setEditing(null);
              setDialogMode("create");
              setDialogOpen(true);
            }}
          >
            + Tambah Transaksi
          </button>
        </div>
      </div>

      {/* Error Banner */}
      <div className="error-banner" role="alert" hidden={!errorMsg}>
        <span>{errorMsg}</span>
        <button
          type="button"
          className="row-action-btn"
          onClick={() => void fetchKeuanganData()}
        >
          Coba lagi
        </button>
      </div>

      {/* F-20: Ringkasan Laporan Keuangan (4 Metrik Utama) */}
      <section
        className="glass-panel no-print"
        aria-label="Ringkasan laporan keuangan"
      >
        <div className="stat-strip">
          <div className="stat-cell">
            <span className="stat-label">Total Omzet (Pemasukan)</span>
            <div className="stat-value-row">
              <span className="stat-value">
                {formatRupiah(summary.totalIncome)}
              </span>
              <span className="stat-qualifier is-positive">
                {summary.incomeCount} transaksi
              </span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Total Pengeluaran</span>
            <div className="stat-value-row">
              <span className="stat-value">
                {formatRupiah(summary.totalExpense)}
              </span>
              <span className="stat-qualifier">
                {summary.expenseCount} transaksi
              </span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Laba Bersih</span>
            <div className="stat-value-row">
              <span className="stat-value">
                {formatRupiah(summary.netProfit)}
              </span>
              <span
                className={`stat-qualifier${summary.netProfit >= 0 ? " is-positive" : ""}`}
              >
                Margin {summary.margin}%
              </span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Rata-rata Nilai Transaksi</span>
            <div className="stat-value-row">
              <span className="stat-value">{formatRupiah(summary.avgTxn)}</span>
              <span className="stat-qualifier">
                {rangeTransactions.length} total
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* F-20: Grafik Arus Kas + Alokasi Kategori */}
      <section
        className="analytics-grid no-print"
        aria-label="Analitik keuangan"
      >
        <article className="glass-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Grafik Arus Kas Harian</h2>
              <p className="panel-caption">
                {chartMode === "income"
                  ? "Tren pemasukan harian pada periode terpilih"
                  : chartMode === "expense"
                    ? "Tren pengeluaran harian pada periode terpilih"
                    : "Tren laba bersih harian pada periode terpilih"}
              </p>
            </div>
            <div className="segmented no-print" role="group" aria-label="Mode grafik">
              <button
                type="button"
                className="seg-btn"
                aria-pressed={chartMode === "income"}
                onClick={() => setChartMode("income")}
              >
                Pemasukan
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={chartMode === "expense"}
                onClick={() => setChartMode("expense")}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={chartMode === "net"}
                onClick={() => setChartMode("net")}
              >
                Laba Bersih
              </button>
            </div>
          </div>
          <div className="panel-body">
            <KeuanganChart points={dailyPoints} mode={chartMode} />
          </div>
        </article>

        <article className="glass-panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Proporsi Kategori</h2>
              <p className="panel-caption">
                Kategori transaksi terbesar pada periode terpilih
              </p>
            </div>
          </div>
          <div className="panel-body">
            {categoryBreakdown.items.length === 0 ? (
              <div className="empty-state" style={{ padding: "2rem 0.5rem" }}>
                <p className="empty-state-title">Belum ada kategori</p>
                <p className="empty-state-desc">
                  Proporsi kategori akan muncul otomatis setelah transaksi
                  dicatat.
                </p>
              </div>
            ) : (
              <>
                <div className="allocation-block">
                  <div className="stacked-bar" aria-label="Proporsi kategori">
                    {categoryBreakdown.items.map((item) => (
                      <div
                        key={`${item.type}-${item.name}`}
                        className={`stacked-seg ${item.segClass}`}
                        style={{ width: `${Math.max(item.pct, 4)}%` }}
                        title={`${item.name}: ${item.pct}%`}
                      />
                    ))}
                  </div>

                  <div className="legend-row">
                    {categoryBreakdown.items.map((item) => (
                      <div
                        key={`${item.type}-${item.name}`}
                        className="legend-item"
                      >
                        <span className="legend-left">
                          <span className={`swatch ${item.segClass}`} />
                          {item.name}
                        </span>
                        <span className="legend-val">{item.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <ul className="feed-list" aria-label="Ringkasan kategori">
                  {categoryBreakdown.items.map((item) => (
                    <li
                      key={`${item.type}-${item.name}`}
                      className="feed-item"
                    >
                      <div className="feed-main">
                        <p className="feed-title">{item.name}</p>
                        <p className="feed-sub">
                          {item.type === "income" ? "Pemasukan" : "Pengeluaran"}
                        </p>
                      </div>
                      <span
                        className={
                          item.type === "income"
                            ? "keu-text-income"
                            : "keu-text-expense"
                        }
                        style={{ fontWeight: 600, fontSize: "0.84rem" }}
                      >
                        {formatRupiah(item.total)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </article>
      </section>

      {/* F-18 & F-19: Tabel Daftar Transaksi Keuangan */}
      <section
        className="glass-panel no-print"
        aria-labelledby="keu-ledger-heading"
      >
        <div className="panel-header">
          <div>
            <h2 id="keu-ledger-heading" className="panel-title">
              Daftar Transaksi Keuangan
            </h2>
            <p className="panel-caption">
              Catatan transaksi pemasukan dan pengeluaran terhubung ke Supabase
            </p>
          </div>
          <span className="stat-qualifier">
            {filteredTransactions.length} transaksi
          </span>
        </div>

        <div className="table-toolbar">
          <div className="table-filters">
            <div className="search-field">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <circle
                  cx="9"
                  cy="9"
                  r="5.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M13.5 13.5L17 17"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                className="text-input"
                placeholder="Cari deskripsi atau kategori…"
                aria-label="Cari transaksi"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div
              style={{
                display: "inline-flex",
                flexWrap: "wrap",
                gap: "0.4rem",
              }}
              role="group"
              aria-label="Filter tipe transaksi"
            >
              {(
                [
                  ["all", "Semua"],
                  ["income", "Pemasukan"],
                  ["expense", "Pengeluaran"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="filter-pill"
                  aria-pressed={typeFilter === key}
                  onClick={() => {
                    setTypeFilter(key);
                    setPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              className="select-input"
              aria-label="Filter kategori"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <select
            className="select-input"
            aria-label="Urutkan transaksi"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as KeuanganSortKey);
              setPage(1);
            }}
          >
            <option value="date_desc">Urutkan: Terbaru</option>
            <option value="date_asc">Urutkan: Terlama</option>
            <option value="amount_desc">Urutkan: Nominal Terbesar</option>
            <option value="amount_asc">Urutkan: Nominal Terkecil</option>
          </select>
        </div>

        <div className="table-scroll">
          <table className="ledger keu-table">
            <thead>
              <tr>
                <th scope="col">Tanggal</th>
                <th scope="col">Deskripsi</th>
                <th scope="col">Kategori</th>
                <th scope="col">Tipe</th>
                <th scope="col">Sumber</th>
                <th scope="col" className="num-right">
                  Nominal
                </th>
                <th scope="col" className="num-right keu-th-action">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={`sk-${idx}`}>
                      <td>
                        <span className="skeleton-line" style={{ width: "84px" }} />
                      </td>
                      <td>
                        <span className="skeleton-line" style={{ width: "160px" }} />
                      </td>
                      <td>
                        <span className="skeleton-line" style={{ width: "90px" }} />
                      </td>
                      <td>
                        <span className="skeleton-line" style={{ width: "80px" }} />
                      </td>
                      <td>
                        <span className="skeleton-line" style={{ width: "70px" }} />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "95px", marginLeft: "auto" }}
                        />
                      </td>
                      <td className="keu-td-action">
                        <span
                          className="skeleton-line"
                          style={{ width: "90px", marginLeft: "auto" }}
                        />
                      </td>
                    </tr>
                  ))
                : paginatedTransactions.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => {
                        setEditing(t);
                        setDialogMode("view");
                        setDialogOpen(true);
                      }}
                    >
                      <td>{formatShortDate(t.transaction_date)}</td>
                      <td>
                        <div className="project-cell">
                          <span className="project-name">
                            {t.description || t.category_name || "Transaksi"}
                          </span>
                          {t.items_count > 0 && (
                            <span className="project-domain">
                              {t.items_count} item produk terkait
                            </span>
                          )}
                          <div className="keu-mobile-meta">
                            <span
                              className={`status-badge ${
                                t.type === "income"
                                  ? "keu-badge-income"
                                  : "keu-badge-expense"
                              }`}
                            >
                              {t.type === "income" ? "Masuk" : "Keluar"}
                            </span>
                            <span
                              className={
                                t.type === "income"
                                  ? "keu-text-income"
                                  : "keu-text-expense"
                              }
                              style={{ fontWeight: 700 }}
                            >
                              {t.type === "income" ? "+" : "-"}
                              {formatRupiah(Number(t.amount) || 0)}
                            </span>
                            <span className="keu-mobile-sub">
                              · {t.category_name ?? "Tanpa kategori"} ·{" "}
                              {formatShortDate(t.transaction_date)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{t.category_name ?? "Tanpa kategori"}</td>
                      <td>
                        <span
                          className={`status-badge ${
                            t.type === "income"
                              ? "keu-badge-income"
                              : "keu-badge-expense"
                          }`}
                        >
                          {t.type === "income" ? "Pemasukan" : "Pengeluaran"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`keu-source-pill${t.task_id ? " is-ai" : ""}`}
                        >
                          {t.task_id ? "Otomatis AI" : "Manual"}
                        </span>
                      </td>
                      <td
                        className={`num-right ${
                          t.type === "income"
                            ? "keu-text-income"
                            : "keu-text-expense"
                        }`}
                        style={{ fontWeight: 600 }}
                      >
                        {t.type === "income" ? "+" : "-"}
                        {formatRupiah(Number(t.amount) || 0)}
                      </td>
                      <td className="num-right keu-td-action">
                        <div className="keu-row-actions">
                          <button
                            type="button"
                            className="row-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditing(t);
                              setDialogMode("edit");
                              setDialogOpen(true);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="row-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(t);
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {!loading && (
          <TablePagination
            totalItems={filteredTransactions.length}
            page={page}
            pageSize={pageSize}
            itemLabel="transaksi"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}

        <div
          className="empty-state"
          hidden={loading || filteredTransactions.length > 0}
        >
          <p className="empty-state-title">
            {transactions.length === 0
              ? "Belum ada transaksi keuangan"
              : "Tidak ada transaksi yang cocok"}
          </p>
          <p className="empty-state-desc">
            {transactions.length === 0
              ? "Mulai catat pemasukan atau pengeluaran pertama usahamu sekarang."
              : "Coba ubah filter tipe, kategori, atau kata kunci pencarian."}
          </p>
          <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.35rem" }}>
            {transactions.length > 0 && (
              <button
                type="button"
                className="btn btn-glass"
                onClick={() => {
                  setTypeFilter("all");
                  setCategoryFilter("all");
                  setSearch("");
                }}
              >
                Reset Filter
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={!business?.id}
              onClick={() => {
                setEditing(null);
                setDialogMode("create");
                setDialogOpen(true);
              }}
            >
              + Tambah Transaksi
            </button>
          </div>
        </div>
      </section>

      <TransactionDialog
        key={
          editing
            ? `${dialogMode}-${editing.id}`
            : dialogOpen
              ? "new-open"
              : "closed"
        }
        open={dialogOpen}
        mode={dialogMode}
        editing={editing}
        defaultDate={todayIso ?? ""}
        categories={categories}
        products={products}
        saving={saving}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSwitchToEdit={() => setDialogMode("edit")}
        onRequestDelete={(txn) => setDeleteTarget(txn)}
        onSubmit={handleSaveTransaction}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi?"
        description={
          deleteTarget
            ? `Transaksi "${deleteTarget.description || deleteTarget.category_name || formatRupiah(Number(deleteTarget.amount))}" (${formatRupiah(Number(deleteTarget.amount) || 0)}) akan dihapus permanen dari database.`
            : ""
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
