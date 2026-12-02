"use client";

interface TablePaginationProps {
  totalItems: number;
  page: number;
  pageSize: number;
  itemLabel: string;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

export function TablePagination({
  totalItems,
  page,
  pageSize,
  itemLabel,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: Array<number | "ellipsis"> = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i += 1) pageNumbers.push(i);
  } else {
    pageNumbers.push(1);
    if (safePage > 3) pageNumbers.push("ellipsis");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i += 1) pageNumbers.push(i);
    if (safePage < totalPages - 2) pageNumbers.push("ellipsis");
    pageNumbers.push(totalPages);
  }

  return (
    <div className="table-pagination" aria-label={`Navigasi halaman ${itemLabel}`}>
      <p className="table-page-summary">
        Menampilkan <strong>{startIdx}</strong>–<strong>{endIdx}</strong> dari{" "}
        <strong>{totalItems}</strong> {itemLabel}
      </p>

      <div className="table-page-size">
        <span className="table-page-size-label">Per halaman</span>
        <select
          className="select-input table-page-size-select"
          aria-label={`Jumlah ${itemLabel} per halaman`}
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
        >
          {PAGE_SIZE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      <div className="table-page-buttons" role="group" aria-label="Pilih halaman">
        <button
          type="button"
          className="page-btn"
          aria-label="Halaman sebelumnya"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          ‹
        </button>

        {pageNumbers.map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`el-${idx}`} className="page-ellipsis" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className="page-btn"
              aria-current={item === safePage ? "page" : undefined}
              onClick={() => onPageChange(item)}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          className="page-btn"
          aria-label="Halaman berikutnya"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          ›
        </button>
      </div>
    </div>
  );
}
