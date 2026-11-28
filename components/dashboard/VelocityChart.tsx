"use client";

import { useMemo, useRef, useState } from "react";
import { formatNumber, RANGE_DATASETS } from "./data";
import type { RangeKey, SeriesKey } from "./types";

interface VelocityChartProps {
  range: RangeKey;
  series: SeriesKey;
}

export function VelocityChart({ range, series }: VelocityChartProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [tooltipLeft, setTooltipLeft] = useState(0);

  const data = RANGE_DATASETS[range];
  const values = data[series];
  const labels = data.labels;
  const unit = series === "deployments" ? "deploys" : "k req";

  const W = 680;
  const H = 238;
  const pad = { top: 18, right: 16, bottom: 28, left: 40 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const { pts, gridLines, lineD, areaD } = useMemo(() => {
    const rawMax = Math.max(...values);
    const step = rawMax <= 10 ? 2 : rawMax <= 25 ? 5 : rawMax <= 80 ? 20 : 100;
    const yMax = Math.ceil((rawMax * 1.15) / step) * step;

    const points = values.map((v, i) => ({
      x: pad.left + (i / (values.length - 1)) * plotW,
      y: pad.top + plotH - (v / yMax) * plotH,
      v,
      label: labels[i],
    }));

    const gridSteps = 4;
    const lines = Array.from({ length: gridSteps + 1 }, (_, i) => ({
      val: Math.round((yMax / gridSteps) * i),
      y: pad.top + plotH - (i / gridSteps) * plotH,
    }));

    const lPath = points
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");
    const aPath = `${lPath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

    return { pts: points, gridLines: lines, lineD: lPath, areaD: aPath };
  }, [labels, pad.left, pad.top, plotH, plotW, values]);

  const activePt = hoveredIndex !== null ? pts[hoveredIndex] : null;

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;

    let closestIdx = 0;
    let minDist = Infinity;
    pts.forEach((p, idx) => {
      const d = Math.abs(p.x - relX);
      if (d < minDist) {
        minDist = d;
        closestIdx = idx;
      }
    });

    const closest = pts[closestIdx];
    const pxLeft = (closest.x / W) * rect.width;
    const clampedLeft = Math.min(Math.max(pxLeft - 52, 8), rect.width - 140);
    setHoveredIndex(closestIdx);
    setTooltipLeft(clampedLeft);
  };

  const handlePointerLeave = () => {
    setHoveredIndex(null);
  };

  return (
    <div className="chart-wrap" id="chart-wrap">
      <div
        className={`chart-tooltip${activePt ? " is-visible" : ""}`}
        id="chart-tooltip"
        role="status"
        aria-live="polite"
        style={{ left: `${tooltipLeft}px` }}
      >
        <div className="chart-tooltip-date" id="tt-date">
          {activePt ? activePt.label : "Date"}
        </div>
        <div className="chart-tooltip-val" id="tt-val">
          {activePt ? `${formatNumber(activePt.v)} ${unit}` : "0"}
        </div>
      </div>

      <svg
        ref={svgRef}
        className="chart-svg"
        id="velocity-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Line chart of deployment velocity over time"
      >
        <defs>
          <linearGradient id="chart-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dbe3ff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#dbe3ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridLines.map((line) => (
          <g key={line.val}>
            <line
              className="chart-grid-line"
              x1={pad.left}
              y1={line.y}
              x2={W - pad.right}
              y2={line.y}
            />
            <text
              className="chart-axis-text"
              x={pad.left - 8}
              y={line.y + 4}
              textAnchor="end"
            >
              {line.val}
            </text>
          </g>
        ))}

        {pts.map((pt, i) => {
          if (pts.length > 7 && i % 2 === 1 && i !== pts.length - 1) {
            return null;
          }
          return (
            <text
              key={pt.label}
              className="chart-axis-text"
              x={pt.x}
              y={H - 6}
              textAnchor="middle"
            >
              {pt.label}
            </text>
          );
        })}

        <path d={areaD} fill="url(#chart-fade)" />
        <path className="chart-line" d={lineD} />

        <line
          className="chart-crosshair"
          id="chart-crosshair"
          x1={activePt ? activePt.x : 0}
          y1={pad.top}
          x2={activePt ? activePt.x : 0}
          y2={pad.top + plotH}
          style={{ opacity: activePt ? 1 : 0 }}
        />
        <circle
          className="chart-dot"
          id="chart-dot"
          cx={activePt ? activePt.x : 0}
          cy={activePt ? activePt.y : 0}
          r={4.5}
          style={{ opacity: activePt ? 1 : 0 }}
        />
        <rect
          id="chart-hit"
          x={pad.left}
          y={pad.top}
          width={plotW}
          height={plotH}
          fill="transparent"
          style={{ cursor: "crosshair" }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        />
      </svg>
    </div>
  );
}
