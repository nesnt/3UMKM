import type { TransactionWithMeta, TxnType } from "./types";

interface ExportExcelInput {
  businessName: string;
  periodLabel: string;
  exportedDate: string;
  rangeKey: string;
  summary: {
    totalIncome: number;
    totalExpense: number;
    netProfit: number;
    margin: number;
    incomeCount: number;
    expenseCount: number;
  };
  categories: {
    name: string;
    type: TxnType;
    pct: number;
    total: number;
  }[];
  transactions: TransactionWithMeta[];
}

const BORDER_THIN = {
  top: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  left: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
  right: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
};

const HEADER_FILL = {
  type: "pattern" as const,
  pattern: "solid" as const,
  fgColor: { argb: "FF1E293B" },
};

const ZEBRA_FILL = {
  type: "pattern" as const,
  pattern: "solid" as const,
  fgColor: { argb: "FFF8FAFC" },
};

const CURRENCY_FMT = '"Rp"#,##0;-"Rp"#,##0;"Rp"0';

export async function downloadKeuanganExcel({
  businessName,
  periodLabel,
  exportedDate,
  rangeKey,
  summary,
  categories,
  transactions,
}: ExportExcelInput): Promise<void> {
  // @ts-expect-error -- use browser bundle to avoid Node-only fstream/rimraf in Turbopack SSR
  const mod = (await import("exceljs/dist/exceljs.min.js")) as unknown as typeof import("exceljs");
  const ExcelJS =
    (mod as unknown as { default?: typeof import("exceljs") }).default ?? mod;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Nova 3UMKM";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Laporan Keuangan", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  // Lebar kolom otomatis lega agar tidak terpotong di Excel / WPS Office
  sheet.columns = [
    { width: 8 },  // A: No
    { width: 16 }, // B: Tanggal
    { width: 16 }, // C: Tipe
    { width: 22 }, // D: Kategori
    { width: 38 }, // E: Deskripsi
    { width: 16 }, // F: Sumber
    { width: 22 }, // G: Nominal
  ];

  // Kop Laporan
  const titleRow = sheet.addRow([`LAPORAN KEUANGAN — ${businessName.toUpperCase()}`]);
  sheet.mergeCells(`A${titleRow.number}:G${titleRow.number}`);
  titleRow.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FF0F172A" } };
  titleRow.height = 26;
  titleRow.alignment = { vertical: "middle" };

  const metaRow = sheet.addRow([
    `Periode: ${periodLabel}   |   Tanggal Ekspor: ${exportedDate}   |   Total: ${transactions.length} transaksi`,
  ]);
  sheet.mergeCells(`A${metaRow.number}:G${metaRow.number}`);
  metaRow.font = { name: "Calibri", size: 10, color: { argb: "FF475569" } };
  metaRow.height = 18;

  sheet.addRow([]);

  // Blok 1: Ringkasan Eksekutif
  const sumHeader = sheet.addRow(["RINGKASAN EKSEKUTIF", "", "Nilai", "Keterangan"]);
  sheet.mergeCells(`A${sumHeader.number}:B${sumHeader.number}`);
  sumHeader.height = 22;
  for (let col = 1; col <= 4; col++) {
    const cell = sumHeader.getCell(col);
    cell.fill = HEADER_FILL;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.border = BORDER_THIN;
    cell.alignment = { vertical: "middle", horizontal: col === 3 ? "right" : "left" };
  }

  const summaryRows: [string, number | string, string, boolean, string?][] = [
    ["Total Omzet (Pemasukan)", summary.totalIncome, `${summary.incomeCount} transaksi masuk`, true, "FF047857"],
    ["Total Pengeluaran", summary.totalExpense, `${summary.expenseCount} transaksi keluar`, true, "FFB91C1C"],
    [
      "Laba Bersih",
      summary.netProfit,
      `Margin ${summary.margin}%`,
      true,
      summary.netProfit >= 0 ? "FF047857" : "FFB91C1C",
    ],
  ];

  summaryRows.forEach(([label, val, note, isCurrency, colorArgb]) => {
    const r = sheet.addRow([label, "", val, note]);
    sheet.mergeCells(`A${r.number}:B${r.number}`);
    r.height = 20;
    for (let col = 1; col <= 4; col++) {
      const cell = r.getCell(col);
      cell.border = BORDER_THIN;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: col === 1 || col === 3,
        color: col === 3 && colorArgb ? { argb: colorArgb } : { argb: "FF1E293B" },
      };
      cell.alignment = { vertical: "middle", horizontal: col === 3 ? "right" : "left" };
    }
    if (isCurrency) {
      r.getCell(3).numFmt = CURRENCY_FMT;
    }
  });

  sheet.addRow([]);

  // Blok 2: Proporsi Kategori (jika ada)
  if (categories.length > 0) {
    const catHeader = sheet.addRow(["PROPORSI KATEGORI", "", "Tipe", "Porsi", "Total (IDR)"]);
    sheet.mergeCells(`A${catHeader.number}:B${catHeader.number}`);
    catHeader.height = 22;
    for (let col = 1; col <= 5; col++) {
      const cell = catHeader.getCell(col);
      cell.fill = HEADER_FILL;
      cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.border = BORDER_THIN;
      cell.alignment = {
        vertical: "middle",
        horizontal: col >= 4 ? "right" : "left",
      };
    }

    categories.forEach((c, idx) => {
      const r = sheet.addRow([
        c.name,
        "",
        c.type === "income" ? "Pemasukan" : "Pengeluaran",
        c.pct / 100,
        c.total,
      ]);
      sheet.mergeCells(`A${r.number}:B${r.number}`);
      r.height = 20;
      for (let col = 1; col <= 5; col++) {
        const cell = r.getCell(col);
        cell.border = BORDER_THIN;
        if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
        cell.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: col >= 4 ? "right" : "left",
        };
      }
      r.getCell(4).numFmt = "0%";
      r.getCell(5).numFmt = CURRENCY_FMT;
    });

    sheet.addRow([]);
  }

  // Blok 3: Daftar Transaksi
  const secTitle = sheet.addRow(["DAFTAR TRANSAKSI KEUANGAN"]);
  sheet.mergeCells(`A${secTitle.number}:G${secTitle.number}`);
  secTitle.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
  secTitle.height = 20;

  const txnHeader = sheet.addRow([
    "No",
    "Tanggal",
    "Tipe",
    "Kategori",
    "Deskripsi",
    "Sumber",
    "Nominal (IDR)",
  ]);
  txnHeader.height = 24;
  for (let col = 1; col <= 7; col++) {
    const cell = txnHeader.getCell(col);
    cell.fill = HEADER_FILL;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.border = BORDER_THIN;
    cell.alignment = {
      vertical: "middle",
      horizontal: col === 1 ? "center" : col === 7 ? "right" : "left",
    };
  }

  transactions.forEach((t, idx) => {
    const isIncome = t.type === "income";
    const signedAmt = isIncome ? Number(t.amount) || 0 : -(Number(t.amount) || 0);
    const r = sheet.addRow([
      idx + 1,
      t.transaction_date,
      isIncome ? "Pemasukan" : "Pengeluaran",
      t.category_name ?? "Tanpa kategori",
      t.description || "-",
      t.task_id ? "Otomatis AI" : "Manual",
      signedAmt,
    ]);
    r.height = 20;
    for (let col = 1; col <= 7; col++) {
      const cell = r.getCell(col);
      cell.border = BORDER_THIN;
      if (idx % 2 === 1) cell.fill = ZEBRA_FILL;
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: col === 7,
        color:
          col === 7 || col === 3
            ? { argb: isIncome ? "FF047857" : "FFB91C1C" }
            : { argb: "FF1E293B" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col === 1 ? "center" : col === 7 ? "right" : "left",
      };
    }
    r.getCell(7).numFmt = CURRENCY_FMT;
  });

  // Baris Total Laba Bersih
  const totalRow = sheet.addRow([
    "",
    "",
    "",
    "",
    "",
    "Laba Bersih",
    summary.netProfit,
  ]);
  sheet.mergeCells(`A${totalRow.number}:E${totalRow.number}`);
  totalRow.height = 22;
  for (let col = 1; col <= 7; col++) {
    const cell = totalRow.getCell(col);
    cell.border = BORDER_THIN;
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color:
        col === 7
          ? { argb: summary.netProfit >= 0 ? "FF047857" : "FFB91C1C" }
          : { argb: "FF0F172A" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col >= 6 ? "right" : "left",
    };
  }
  totalRow.getCell(7).numFmt = CURRENCY_FMT;

  // Unduh file .xlsx
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slugName = businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.href = url;
  link.download = `laporan-keuangan-${slugName}-${rangeKey}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
