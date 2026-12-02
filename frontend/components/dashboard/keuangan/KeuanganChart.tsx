"use client";

import { useMemo, useRef, useState } from "react";
import { formatRupiah, type DailyPoint } from "./types";

export type KeuanganChartMode = "income" | "expense" | "net";

interface KeuanganChartProps {
  points: DailyPoint[];
  mode: KeuanganChartMode;
  variant?: "screen" | "print";
}

function formatAxisCompact(val: number): string {
  if (val === 0) return "0";
  const abs = Math.abs(val);
  if (abs >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}jt`;
  }
  if (abs >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}rb`;
  }
  return String(Math.round(val));
}

function pickNiceStep(rawMax: number): number {
  if (rawMax <= 10_000) return 2_500;
  if (rawMax <= 50_000) return 10_000;
  if (rawMax <= 200_000) return 50_000;
  if (rawMax <= 500_000) return 100_000;
  if (rawMax <= 1_000_000) return 250_000;
  if (rawMax <= 5_000_000) return 1_000_000;
  return Math.pow(10, Math.floor(Math.log10(rawMax))) / 2;
}

export function KeuanganChart({
  points,
  mode,
  variant = "screen",
}: KeuanganChartProps) {
  const isPrint = variant === "print";
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipLeft, setTooltipLeft] = useState(0);

  const W = 680;
  const H = isPrint ? 200 : 238;
  const pad = { top: 18, right: 16, bottom: 28, left: 52 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const seriesLabel =
    mode === "income"
      ? "Pemasukan"
      : mode === "expense"
        ? "Pengeluaran"
        : "Laba Bersih";

  const { coords, gridLines, lineD, areaD } = useMemo(() => {
    if (points.length === 0) {
      return { coords: [], gridLines: [], lineD: "", areaD: "" };
    }

    const values = points.map((p) =>
      mode === "income" ? p.income : mode === "expense" ? p.expense : p.net
    );

    const minRaw = Math.min(0, ...values);
    const maxRaw = Math.max(10_000, ...values);
    const step = pickNiceStep(maxRaw - minRaw);
    const yMin = minRaw < 0 ? Math.floor(minRaw / step) * step : 0;
    const yMax = Math.max(step * 4, Math.ceil((maxRaw * 1.12) / step) * step);
    const ySpan = Math.max(yMax - yMin, 1);

    const toY = (v: number) => pad.top + plotH - ((v - yMin) / ySpan) * plotH;

    const pts = points.map((p, i) => {
      const val = values[i] ?? 0;
      return {
        x:
          points.length === 1
            ? pad.left + plotW / 2
            : pad.left + (i / (points.length - 1)) * plotW,
        y: toY(val),
        val,
        point: p,
      };
    });

    const gridSteps = 4;
    const lines = Array.from({ length: gridSteps + 1 }, (_, i) => {
      const val = yMin + (ySpan / gridSteps) * i;
      return {
        val: Math.round(val),
        y: toY(val),
      };
    });

    const baseY = toY(0);

    // Jika baru ada 1 tanggal, gambar garis datar halus melintasi area grafik agar tampil simetris seperti Foto 1
    let lPath = "";
    let aPath = "";
    if (pts.length === 1) {
      const only = pts[0]!;
      lPath = `M ${pad.left.toFixed(1)} ${only.y.toFixed(1)} L ${(pad.left + plotW).toFixed(1)} ${only.y.toFixed(1)}`;
      aPath = `${lPath} L ${(pad.left + plotW).toFixed(1)} ${baseY.toFixed(1)} L ${pad.left.toFixed(1)} ${baseY.toFixed(1)} Z`;
    } else {
      lPath = pts
        .map(
          (pt, i) =>
            `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
        )
        .join(" ");
      aPath = `${lPath} L ${pts[pts.length - 1]!.x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0]!.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
    }

    return { coords: pts, gridLines: lines, lineD: lPath, areaD: aPath };
  }, [mode, pad.left, pad.top, plotH, plotW, points]);

  if (points.length === 0) {
    return (
      <div className="empty-state" style={{ padding: "2.25rem 1rem" }}>
        <p className="empty-state-title">Belum ada data grafik</p>
        <p className="empty-state-desc">
          Tambahkan transaksi pemasukan atau pengeluaran untuk melihat tren arus
          kas harian.
        </p>
      </div>
    );
  }

  const activePt = hoveredIndex !== null ? coords[hoveredIndex] : null;

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg || coords.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;

    let closestIdx = 0;
    let minDist = Infinity;
    coords.forEach((p, idx) => {
      const d = Math.abs(p.x - relX);
      if (d < minDist) {
        minDist = d;
        closestIdx = idx;
      }
    });

    const closest = coords[closestIdx]!;
    const pxLeft = (closest.x / W) * rect.width;
    const clampedLeft = Math.min(Math.max(pxLeft - 62, 8), rect.width - 170);
    setHoveredIndex(closestIdx);
    setTooltipLeft(clampedLeft);
  };

  const labelStep = Math.max(1, Math.ceil(coords.length / 7));
  const gradId = isPrint ? "keu-chart-fade-print" : "keu-chart-fade";

  return (
    <div className="chart-wrap">
      {!isPrint && (
        <div
          className={`chart-tooltip${activePt ? " is-visible" : ""}`}
          role="status"
          aria-live="polite"
          style={{ left: `${tooltipLeft}px` }}
        >
          <div className="chart-tooltip-date">
            {activePt ? activePt.point.label : "Tanggal"}
          </div>
          <div className="chart-tooltip-val">
            {activePt
              ? `${seriesLabel}: ${formatRupiah(activePt.val)}`
              : "Rp 0"}
          </div>
        </div>
      )}

      <svg
        ref={svgRef}
        className={`chart-svg${isPrint ? " keu-print-chart-svg" : ""}`}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Grafik ${seriesLabel} harian`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isPrint ? "#2563eb" : "#dbe3ff"}
              stopOpacity={isPrint ? "0.24" : "0.22"}
            />
            <stop
              offset="100%"
              stopColor={isPrint ? "#2563eb" : "#dbe3ff"}
              stopOpacity="0"
            />
          </linearGradient>
        </defs>

        {gridLines.map((line, i) => (
          <g key={i}>
            <line
              className="chart-grid-line"
              x1={pad.left}
              y1={line.y}
              x2={W - pad.right}
              y2={line.y}
              style={isPrint ? { stroke: "#e5e7eb", strokeWidth: 1 } : undefined}
            />
            <text
              className="chart-axis-text"
              x={pad.left - 8}
              y={line.y + 4}
              textAnchor="end"
              style={isPrint ? { fill: "#4b5563" } : undefined}
            >
              {formatAxisCompact(line.val)}
            </text>
          </g>
        ))}

        {coords.map((pt, i) => {
          if (i % labelStep !== 0 && i !== coords.length - 1) {
            return null;
          }
          return (
            <text
              key={pt.point.date}
              className="chart-axis-text"
              x={pt.x}
              y={H - 6}
              textAnchor="middle"
              style={isPrint ? { fill: "#4b5563" } : undefined}
            >
              {pt.point.label}
            </text>
          );
        })}

        {areaD && <path d={areaD} fill={`url(#${gradId})`} />}
        {lineD && (
          <path
            className="chart-line"
            d={lineD}
            style={
              isPrint
                ? { stroke: "#1d4ed8", strokeWidth: 2.5 }
                : undefined
            }
          />
        )}

        {isPrint &&
          coords.map((pt) => (
            <circle
              key={`dot-${pt.point.date}`}
              cx={pt.x}
              cy={pt.y}
              r="3.8"
              fill="#1d4ed8"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          ))}

        {!isPrint && (
          <>
            <line
              className="chart-crosshair"
              x1={activePt ? activePt.x : 0}
              y1={pad.top}
              x2={activePt ? activePt.x : 0}
              y2={pad.top + plotH}
              style={{ opacity: activePt ? 1 : 0 }}
            />

            <circle
              className="chart-dot"
              cx={activePt ? activePt.x : 0}
              cy={activePt ? activePt.y : 0}
              r="4.5"
              style={{ opacity: activePt ? 1 : 0 }}
            />

            <rect
              x={pad.left}
              y={pad.top}
              width={plotW}
              height={plotH}
              fill="transparent"
              style={{ cursor: "crosshair" }}
              onPointerMove={handlePointerMove}
              onPointerLeave={() => setHoveredIndex(null)}
            />
          </>
        )}
      </svg>
    </div>
  );
}
