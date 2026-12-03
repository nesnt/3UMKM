"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDashboard } from "./DashboardContext";
import { TablePagination } from "./TablePagination";
import {
  ProductDrawer,
  type ProductDrawerMode,
  type ProductFormPayload,
} from "./stok/ProductDrawer";
import { StockHistoryDrawer } from "./stok/StockHistoryDrawer";
import {
  formatQty,
  formatRupiah,
  formatShortDateTime,
  isProductLowStock,
  isProductOutOfStock,
  type ProductRow,
  type StockStatusFilter,
  type StokSortKey,
} from "./stok/types";
import "./stok/stok.css";

export function StokContent() {
  const router = useRouter();
  const { business, businessType, authLoading, showToast, refreshStockCount, dataSyncTick } =
    useDashboard();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters (F-28)
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>("all");
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<StokSortKey>("updated_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Drawer & Confirm Modal state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<ProductDrawerMode>("create");
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ProductRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const businessId = business?.id ?? null;

  const loadProducts = useCallback(async (targetBusinessId: string) => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("business_id", targetBusinessId)
      .eq("item_type", "goods")
      .is("deleted_at", null)
      .order("updated_at", { ascending: false });

    if (error) throw error;
    return data ?? [];
  }, []);

  const fetchStokData = useCallback(async () => {
    if (!businessId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await loadProducts(businessId);
      setProducts(rows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal memuat data stok dari Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [businessId, loadProducts]);

  useEffect(() => {
    if (!authLoading && businessType === "service") {
      router.replace("/dashboard");
    }
  }, [authLoading, businessType, router]);

  useEffect(() => {
    let active = true;

    const run = async () => {
      if (!businessId || businessType === "service") {
        if (!authLoading && active) setLoading(false);
        return;
      }
      try {
        const rows = await loadProducts(businessId);
        if (!active) return;
        setErrorMsg(null);
        setProducts(rows);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memuat data stok dari Supabase."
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
  }, [authLoading, businessId, businessType, dataSyncTick, loadProducts]);

  // Daftar satuan yang ada di katalog untuk filter cepat
  const availableUnits = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.unit) set.add(p.unit);
    });
    return Array.from(set).sort();
  }, [products]);

  // Ringkasan KPI Stok Barang
  const summary = useMemo(() => {
    let totalUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let stockValuation = 0;

    products.forEach((p) => {
      const qty = Number(p.stock_qty) || 0;
      totalUnits += qty;
      if (isProductOutOfStock(p)) outOfStockCount += 1;
      if (isProductLowStock(p)) lowStockCount += 1;
      const unitVal =
        p.cost_price !== null ? Number(p.cost_price) : Number(p.price) || 0;
      stockValuation += qty * unitVal;
    });

    return {
      totalCatalog: products.length,
      totalUnits,
      lowStockCount,
      outOfStockCount,
      stockValuation,
    };
  }, [products]);

  // Filtered + Sorted list (F-28)
  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = products.filter((p) => {
      if (unitFilter !== "all" && (p.unit || "pcs") !== unitFilter) {
        return false;
      }

      const out = isProductOutOfStock(p);
      const low = isProductLowStock(p);

      if (statusFilter === "out" && !out) return false;
      if (statusFilter === "low" && !low) return false;
      if (statusFilter === "safe" && low) return false;

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        (p.unit ?? "").toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sort === "stock_asc") {
        return (Number(a.stock_qty) || 0) - (Number(b.stock_qty) || 0);
      }
      if (sort === "name_asc") return a.name.localeCompare(b.name);
      if (sort === "price_desc") return Number(b.price) - Number(a.price);
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [products, search, sort, statusFilter, unitFilter]);

  const paginatedProducts = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, page, pageSize]);

  // CRUD Handlers (F-27)
  const handleSaveProduct = async (payload: ProductFormPayload) => {
    if (!businessId) return;
    setSaving(true);

    try {
      const supabase = createClient();

      if (editing) {
        const { error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editing.id)
          .eq("business_id", businessId);

        if (error) throw error;
        showToast(`Barang "${payload.name}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase.from("products").insert({
          business_id: businessId,
          ...payload,
        });

        if (error) throw error;
        showToast(`Barang "${payload.name}" berhasil ditambahkan.`);
      }

      setDrawerOpen(false);
      setEditing(null);
      await Promise.all([fetchStokData(), refreshStockCount()]);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!businessId || !deleteTarget) return;
    setDeleting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("products")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", deleteTarget.id)
        .eq("business_id", businessId);

      if (error) throw error;
      showToast(`Barang "${deleteTarget.name}" dihapus dari stok.`);
      if (editing?.id === deleteTarget.id) {
        setDrawerOpen(false);
        setEditing(null);
      }
      setDeleteTarget(null);
      await Promise.all([fetchStokData(), refreshStockCount()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus barang."
      );
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading || businessType === "service") {
    return null;
  }

  return (
    <>
      {/* Toolbar atas: Tambah Barang */}
      <div
        className="workspace-toolbar stok-top-toolbar"
        style={{ justifyContent: "flex-end" }}
      >
        <button
          type="button"
          className="btn btn-primary stok-add-btn"
          disabled={!businessId}
          onClick={() => {
            setEditing(null);
            setDrawerMode("create");
            setDrawerOpen(true);
          }}
        >
          + Tambah Barang
        </button>
      </div>

      {/* Error Banner */}
      <div className="error-banner" role="alert" hidden={!errorMsg}>
        <span>{errorMsg}</span>
        <button
          type="button"
          className="row-action-btn"
          onClick={() => void fetchStokData()}
        >
          Coba lagi
        </button>
      </div>

      {/* F-29: Peringatan Otomatis Stok Menipis / Habis */}
      <div
        className={`stok-low-banner${summary.outOfStockCount > 0 ? " is-critical" : ""}`}
        role="status"
        hidden={loading || summary.lowStockCount === 0}
      >
        <span>
          ⚠ <strong>{summary.lowStockCount} barang</strong>{" "}
          {summary.outOfStockCount > 0
            ? `(${summary.outOfStockCount} habis) berada di bawah batas minimum stok. Segera lakukan restock.`
            : "berada di bawah batas minimum stok. Segera lakukan restock."}
        </span>
        <button
          type="button"
          className="row-action-btn"
          onClick={() =>
            setStatusFilter((prev) => (prev === "low" ? "all" : "low"))
          }
        >
          {statusFilter === "low"
            ? "Tampilkan Semua"
            : "Lihat Stok Menipis"}
        </button>
      </div>

      {/* Ringkasan KPI Stok Barang */}
      <section className="glass-panel" aria-label="Ringkasan inventaris stok">
        <div className="stat-strip">
          <div className="stat-cell">
            <span className="stat-label">Total Jenis Barang</span>
            <div className="stat-value-row">
              <span className="stat-value">{summary.totalCatalog}</span>
              <span className="stat-qualifier">item katalog aktif</span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Total Unit Tersedia</span>
            <div className="stat-value-row">
              <span className="stat-value">
                {formatQty(summary.totalUnits)}
              </span>
              <span className="stat-qualifier is-positive">unit barang</span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Stok Menipis / Habis</span>
            <div className="stat-value-row">
              <span
                className={`stat-value${
                  summary.outOfStockCount > 0
                    ? " stok-stat-danger"
                    : summary.lowStockCount > 0
                      ? " stok-stat-warn"
                      : ""
                }`}
              >
                {summary.lowStockCount}
              </span>
              <span className="stat-qualifier">
                {summary.lowStockCount > 0 ? "perlu restock" : "semua aman"}
              </span>
            </div>
          </div>

          <div className="stat-cell">
            <span className="stat-label">Estimasi Nilai Stok</span>
            <div className="stat-value-row">
              <span className="stat-value">
                {formatRupiah(summary.stockValuation)}
              </span>
              <span className="stat-qualifier">berdasarkan HPP/harga</span>
            </div>
          </div>
        </div>
      </section>

      {/* F-27, F-28, F-29: Tabel Daftar Stok Barang */}
      <section className="glass-panel" aria-labelledby="stok-ledger-heading">
        <div className="panel-header">
          <div>
            <h2 id="stok-ledger-heading" className="panel-title">
              Daftar Stok Barang
            </h2>
            <p className="panel-caption">
              Klik baris untuk melihat detail lengkap, atau pantau stok yang
              otomatis terpotong saat penjualan di Keuangan.
            </p>
          </div>
          <span className="stat-qualifier">
            {filteredProducts.length} barang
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
                placeholder="Cari nama barang atau SKU…"
                aria-label="Cari barang"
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
              aria-label="Filter status stok"
            >
              {(
                [
                  ["all", "Semua"],
                  ["safe", "Aman"],
                  ["low", "Menipis"],
                  ["out", "Habis"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="filter-pill"
                  aria-pressed={statusFilter === key}
                  onClick={() => {
                    setStatusFilter(key);
                    setPage(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              className="select-input"
              aria-label="Filter satuan barang"
              value={unitFilter}
              onChange={(e) => {
                setUnitFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua Satuan</option>
              {availableUnits.map((u) => (
                <option key={u} value={u}>
                  Satuan: {u}
                </option>
              ))}
            </select>
          </div>

          <select
            className="select-input"
            aria-label="Urutkan barang"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as StokSortKey);
              setPage(1);
            }}
          >
            <option value="updated_desc">Urutkan: Terbaru</option>
            <option value="stock_asc">Urutkan: Stok Sedikit</option>
            <option value="name_asc">Urutkan: Nama (A–Z)</option>
            <option value="price_desc">Urutkan: Harga Tertinggi</option>
          </select>
        </div>

        <div className="table-scroll">
          <table className="ledger stok-table">
            <thead>
              <tr>
                <th scope="col">Nama Barang</th>
                <th scope="col">Satuan</th>
                <th scope="col" className="num-right">
                  Harga Jual
                </th>
                <th scope="col" className="num-right">
                  Stok / Min
                </th>
                <th scope="col">Status</th>
                <th scope="col">Diperbarui</th>
                <th scope="col" className="num-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={`sk-${idx}`}>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "160px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "68px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "90px", marginLeft: "auto" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "75px", marginLeft: "auto" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "86px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "84px" }}
                        />
                      </td>
                      <td>
                        <span
                          className="skeleton-line"
                          style={{ width: "90px", marginLeft: "auto" }}
                        />
                      </td>
                    </tr>
                  ))
                : paginatedProducts.map((p) => {
                    const outOfStock = isProductOutOfStock(p);
                    const low = isProductLowStock(p);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => {
                          setEditing(p);
                          setDrawerMode("view");
                          setDrawerOpen(true);
                        }}
                      >
                        <td>
                          <div className="project-cell">
                            <span className="project-name">{p.name}</span>
                            <span className="project-domain">
                              {p.sku ? `SKU: ${p.sku}` : "SKU otomatis"}
                            </span>
                            <div className="stok-mobile-meta">
                              <span
                                className={`status-badge ${
                                  outOfStock
                                    ? "stok-badge-out"
                                    : low
                                      ? "stok-badge-warn"
                                      : "stok-badge-safe"
                                }`}
                              >
                                {outOfStock
                                  ? "Habis"
                                  : low
                                    ? "Menipis"
                                    : "Aman"}
                              </span>
                              <span
                                className={
                                  outOfStock
                                    ? "stok-qty-low"
                                    : low
                                      ? "stok-qty-warn"
                                      : "stok-mobile-qty"
                                }
                              >
                                {formatQty(p.stock_qty)} {p.unit || "pcs"}
                              </span>
                              <span className="stok-mobile-price">
                                · {formatRupiah(Number(p.price) || 0)}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="stok-type-pill">
                            {p.unit || "pcs"}
                          </span>
                        </td>
                        <td className="num-right" style={{ fontWeight: 600 }}>
                          {formatRupiah(Number(p.price) || 0)}
                        </td>
                        <td className="num-right">
                          <span
                            className={
                              outOfStock
                                ? "stok-qty-low"
                                : low
                                  ? "stok-qty-warn"
                                  : ""
                            }
                          >
                            {formatQty(p.stock_qty)}
                            <span style={{ color: "var(--ink-muted)" }}>
                              {" "}
                              / {formatQty(p.min_stock)} {p.unit || "pcs"}
                            </span>
                          </span>
                        </td>
                        <td>
                          {outOfStock ? (
                            <span className="status-badge stok-badge-out">
                              Stok Habis
                            </span>
                          ) : low ? (
                            <span className="status-badge stok-badge-warn">
                              Stok Menipis
                            </span>
                          ) : (
                            <span className="status-badge stok-badge-safe">
                              Stok Aman
                            </span>
                          )}
                        </td>
                        <td>{formatShortDateTime(p.updated_at)}</td>
                        <td className="num-right">
                          <div className="stok-row-actions">
                            <button
                              type="button"
                              className="row-action-btn stok-icon-btn"
                              title="Riwayat stok"
                              aria-label={`Riwayat stok ${p.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryTarget(p);
                              }}
                            >
                              <svg
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M4.2 10A5.8 5.8 0 1 1 5.9 14.1M4.2 10V6.8M4.2 10H7.4M10 6.8V10L12.4 11.4"
                                  stroke="currentColor"
                                  strokeWidth="1.55"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="row-action-btn stok-icon-btn"
                              title="Edit barang"
                              aria-label={`Edit ${p.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditing(p);
                                setDrawerMode("edit");
                                setDrawerOpen(true);
                              }}
                            >
                              <svg
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M13.8 3.6L16.4 6.2L7.2 15.4H4.6V12.8L13.8 3.6Z"
                                  stroke="currentColor"
                                  strokeWidth="1.55"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                            <button
                              type="button"
                              className="row-action-btn stok-icon-btn is-danger"
                              title="Hapus barang"
                              aria-label={`Hapus ${p.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(p);
                              }}
                            >
                              <svg
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M4.5 5.8H15.5M8 5.8V4.3C8 3.9 8.3 3.5 8.8 3.5H11.2C11.7 3.5 12 3.9 12 4.3V5.8M6.2 5.8L6.8 15.2C6.8 15.9 7.4 16.5 8.2 16.5H11.8C12.6 16.5 13.2 15.9 13.2 15.2L13.8 5.8"
                                  stroke="currentColor"
                                  strokeWidth="1.55"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>

        {!loading && (
          <TablePagination
            totalItems={filteredProducts.length}
            page={page}
            pageSize={pageSize}
            itemLabel="barang"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}

        <div
          className="empty-state"
          hidden={loading || filteredProducts.length > 0}
        >
          <p className="empty-state-title">
            {products.length === 0
              ? "Belum ada stok barang"
              : "Tidak ada barang yang cocok"}
          </p>
          <p className="empty-state-desc">
            {products.length === 0
              ? "Tambahkan barang pertamamu agar stok bisa dipantau dan terhubung otomatis dengan penjualan di Keuangan."
              : "Coba ubah filter status stok, satuan, atau kata kunci pencarian."}
          </p>
          <div style={{ display: "flex", gap: "0.6rem", marginTop: "0.35rem" }}>
            {products.length > 0 && (
              <button
                type="button"
                className="btn btn-glass"
                onClick={() => {
                  setStatusFilter("all");
                  setUnitFilter("all");
                  setSearch("");
                }}
              >
                Reset Filter
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              disabled={!businessId}
              onClick={() => {
                setEditing(null);
                setDrawerMode("create");
                setDrawerOpen(true);
              }}
            >
              + Tambah Barang
            </button>
          </div>
        </div>
      </section>

      <ProductDrawer
        key={
          editing
            ? `${drawerMode}-${editing.id}`
            : drawerOpen
              ? "new-open"
              : "closed"
        }
        open={drawerOpen}
        mode={drawerMode}
        editing={editing}
        existingSkus={products
          .map((p) => p.sku)
          .filter((s): s is string => Boolean(s))}
        saving={saving}
        onClose={() => {
          setDrawerOpen(false);
          setEditing(null);
        }}
        onSwitchToEdit={() => setDrawerMode("edit")}
        onRequestDelete={(prod) => setDeleteTarget(prod)}
        onSubmit={handleSaveProduct}
      />

      <StockHistoryDrawer
        key={historyTarget ? `history-${historyTarget.id}` : "history-closed"}
        product={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Barang?"
        description={
          deleteTarget
            ? `Barang "${deleteTarget.name}" akan dihapus dari daftar stok aktif (riwayat transaksi penjualan lama tetap aman).`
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
