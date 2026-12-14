"use client";

import { useEffect, useId, useRef, useState } from "react";
import "./nova-loading.css";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (x: number) => x * x * (3 - 2 * x);

// Proyeksi isometrik sejati (30°): x ke kanan-bawah, y ke kiri-bawah, z ke atas
const A = 16.5;
const B = 9.526;
const Z = 19.05;
const OX = 110;
const OY = 90;
const N = 4;
const H = 2.8;
const CYCLE = 6.4;

type Pt3 = [number, number, number?];

const pt = ([x, y, z = 0]: Pt3) =>
  `${(OX + (x - y) * A).toFixed(1)} ${(OY + (x + y) * B - z * Z).toFixed(1)}`;
const xy = (p: Pt3): [number, number] => {
  const [px, py] = pt(p).split(" ").map(Number);
  return [px ?? 0, py ?? 0];
};
const line = (...p: Pt3[]) => `M${p.map(pt).join("L")}`;
const loop = (...p: Pt3[]) => `${line(...p)}Z`;

const boxD = (x: number, y: number, z: number, w: number, d: number, h: number) => {
  const t = z + h;
  return (
    loop([x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]) +
    [
      [x, y + d],
      [x + w, y + d],
      [x + w, y],
    ]
      .map(([a, b]) => line([a, b, t], [a, b, z]))
      .join("") +
    line([x, y + d, z], [x + w, y + d, z], [x + w, y, z])
  );
};

type FaceSpec = [path: string, fill: string, opacity: number, start: number, end: number, screen?: number];
type StrokeSpec = [cls: string, path: string, start: number, end: number, tip?: number];

const boxF = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  a: number,
  b: number,
  o = 1
): FaceSpec[] => {
  const t = z + h;
  return [
    [loop([x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t]), "#34d399", 0.2 * o, a, b],
    [loop([x, y + d, z], [x + w, y + d, z], [x + w, y + d, t], [x, y + d, t]), "#34d399", 0.1 * o, a, b],
    [loop([x + w, y + d, z], [x + w, y, z], [x + w, y, t], [x + w, y + d, t]), "#34d399", 0.04 * o, a, b],
  ];
};

const CK: [number, number, number] = [3, 2, 0.38];
const ringPath = (r: number) =>
  loop(
    ...Array.from({ length: 28 }, (_, i): Pt3 => [
      CK[0] + r * Math.cos((i * Math.PI) / 14),
      0,
      CK[1] + r * Math.sin((i * Math.PI) / 14),
    ])
  );
const handD = (t: number) =>
  line(
    [CK[0], 0, CK[1]],
    [CK[0] + 0.28 * Math.sin(t * 0.9), 0, CK[1] + 0.28 * Math.cos(t * 0.9)]
  );

const [LEAF_X, LEAF_Y] = xy([0.45, 3.45, 0.35]);
const LEAF_PATHS = [
  [-13, -13, -7, -24],
  [11, -15, 13, -24],
  [0, -17, -1, -29],
].map(
  ([cx, cy, ex, ey]) =>
    `M${LEAF_X} ${LEAF_Y}Q${LEAF_X + cx} ${LEAF_Y + cy} ${LEAF_X + ex} ${LEAF_Y + ey}Q${LEAF_X + ex - cx} ${LEAF_Y + ey - cy} ${LEAF_X} ${LEAF_Y}Z`
);

const STROKES: StrokeSpec[] = (() => {
  const s: StrokeSpec[] = [["floor", loop([0, 0], [N, 0], [N, N], [0, N]), 0, 0.16, 1]];
  for (let i = 1; i < 4; i++) {
    s.push(
      ["grid", line([i, 0], [i, N]), 0.05 + i * 0.02, 0.2 + i * 0.02],
      ["grid", line([0, i], [N, i]), 0.06 + i * 0.02, 0.21 + i * 0.02]
    );
  }
  s.push(
    ["wall", line([0, 0], [0, 0, H]), 0.14, 0.26, 1],
    ["wall", line([0, N], [0, N, H]), 0.16, 0.28, 1],
    ["wall", line([N, 0], [N, 0, H]), 0.18, 0.3, 1],
    ["rim", line([0, N, H], [0, 0, H], [N, 0, H]), 0.26, 0.42, 1],
    ["front", line([N, N], [N, N, H]), 0.3, 0.4],
    ["front", line([0, N, H], [N, N, H], [N, 0, H]), 0.34, 0.46],
    [
      "win",
      loop([0, 1, 1.1], [0, 3, 1.1], [0, 3, 2.2], [0, 1, 2.2]) +
        line([0, 2, 1.1], [0, 2, 2.2]) +
        line([0, 1, 1.65], [0, 3, 1.65]),
      0.44,
      0.56,
    ],
    ["obj", boxD(1, 0.4, 0, 2.2, 1.2, 0.75), 0.5, 0.64],
    ["obj", boxD(1.8, 1, 0.75, 0.6, 0.25, 0.03), 0.58, 0.64],
    ["obj", boxD(2, 0.62, 0.75, 0.2, 0.08, 0.15), 0.6, 0.66],
    ["obj", boxD(1.7, 0.6, 0.9, 0.8, 0.12, 0.55), 0.62, 0.72],
    ["obj", boxD(2, 2.25, 0, 0.2, 0.2, 0.38), 0.66, 0.72],
    ["obj", boxD(1.7, 1.95, 0.38, 0.8, 0.8, 0.1), 0.68, 0.76],
    ["obj", boxD(1.7, 2.65, 0.48, 0.8, 0.1, 0.7), 0.72, 0.8],
    ["obj", boxD(2.75, 0.9, 0.75, 0.2, 0.2, 0.2), 0.6, 0.68],
    ["obj", boxD(0.25, 3.25, 0, 0.4, 0.4, 0.35), 0.62, 0.7]
  );
  LEAF_PATHS.forEach((d, i) => s.push(["obj", d, 0.68 + i * 0.02, 0.76 + i * 0.02]));
  s.push(["win", ringPath(CK[2]), 0.5, 0.58], ["obj", line([CK[0], 0, CK[1]], [CK[0] + 0.1, 0, CK[1] + 0.12]), 0.56, 0.6]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    s.push([
      "obj",
      line(
        [CK[0] + CK[2] * 0.8 * Math.sin(a), 0, CK[1] + CK[2] * 0.8 * Math.cos(a)],
        [CK[0] + CK[2] * Math.sin(a), 0, CK[1] + CK[2] * Math.cos(a)]
      ),
      0.54,
      0.58,
    ]);
  }
  s.push(["wall", handD(0), 0.56, 0.6]);
  return s;
})();

const CLOCK_HAND_INDEX = STROKES.length - 1;

const NODES: Array<[Pt3, number]> = [
  [[0, 0, H], 0.4],
  [[0, N, H], 0.42],
  [[N, 0, H], 0.44],
  [[3.2, 1.6, 0.75], 0.62],
  [[2.5, 0.72, 1.45], 0.74],
  [[2.5, 2.75, 1.18], 0.8],
];

const [MUG_X, MUG_Y] = xy([2.85, 1, 0.97]);

export function NovaIsometricLoader({
  label = "Merakit kantor virtual 3D",
  inline = false,
}: {
  label?: string;
  inline?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const fgId = `nova-fg-${uid}`;
  const wgId = `nova-wg-${uid}`;

  const facesRef = useRef<SVGGElement | null>(null);
  const strokesRef = useRef<SVGGElement | null>(null);
  const steamRef = useRef<SVGGElement | null>(null);
  const nodesRef = useRef<SVGGElement | null>(null);
  const tipRef = useRef<SVGCircleElement | null>(null);

  const facesSpec: FaceSpec[] = [
    [loop([0, 0], [N, 0], [N, N], [0, N]), `url(#${fgId})`, 1, 0.02, 0.2],
    [loop([0, 0], [0, N], [0, N, H], [0, 0, H]), `url(#${wgId})`, 1, 0.34, 0.5],
    [loop([0, 0], [N, 0], [N, 0, H], [0, 0, H]), `url(#${wgId})`, 0.7, 0.36, 0.52],
    [loop([0, 1, 1.1], [0, 3, 1.1], [0, 3, 2.2], [0, 1, 2.2]), "#ffffff", 0.07, 0.52, 0.6],
    ...boxF(1, 0.4, 0, 2.2, 1.2, 0.75, 0.54, 0.66),
    ...boxF(1.7, 0.6, 0.9, 0.8, 0.12, 0.55, 0.66, 0.74, 0.6),
    ...boxF(1.7, 1.95, 0.38, 0.8, 0.8, 0.1, 0.7, 0.78, 0.7),
    [loop([1.7, 0.72, 0.9], [2.5, 0.72, 0.9], [2.5, 0.72, 1.45], [1.7, 0.72, 1.45]), "#6ee7b7", 0.6, 0.72, 0.8, 1],
    ...boxF(2.75, 0.9, 0.75, 0.2, 0.2, 0.2, 0.62, 0.7, 0.8),
    ...boxF(0.25, 3.25, 0, 0.4, 0.4, 0.35, 0.64, 0.72, 0.8),
    [ringPath(CK[2]), "#6ee7b7", 0.08, 0.5, 0.58],
    ...LEAF_PATHS.map((d, i): FaceSpec => [d, "#34d399", 0.35, 0.72 + i * 0.02, 0.8 + i * 0.02]),
  ];

  useEffect(() => {
    const fEl = Array.from(facesRef.current?.children ?? []) as SVGPathElement[];
    const sEl = Array.from(strokesRef.current?.children ?? []) as SVGPathElement[];
    const stEl = Array.from(steamRef.current?.children ?? []) as SVGPathElement[];
    const nEl = Array.from(nodesRef.current?.children ?? []) as SVGGElement[];
    const tip = tipRef.current;
    if (!sEl.length) return;

    const lens = sEl.map((el) => el.getTotalLength());
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prevDash = new Array<string>(sEl.length).fill("");
    const prevOp = new Array<string>(sEl.length).fill("");
    const prevFaceOp = new Array<string>(fEl.length).fill("");
    const prevCoreR = new Array<string>(nEl.length).fill("");
    const prevRingR = new Array<string>(nEl.length).fill("");
    const prevRingOp = new Array<string>(nEl.length).fill("");
    let prevTipOp = "";

    const renderFrame = (u: number, t: number) => {
      const out = ease(seg(u, 0.9, 0.97));
      const n = sEl.length;
      let tipI = -1;
      let tipD = 0;

      sEl.forEach((el, i) => {
        const s = STROKES[i];
        if (!s) return;
        const d = ease(seg(u, s[2], s[3]));
        const e = ease(seg(u, 0.9 + (0.04 * i) / n, 0.96 + (0.04 * i) / n));
        const dash = (1 - d - e).toFixed(4);
        const op = d > 0.001 && e < 0.999 ? "1" : "0";
        if (prevDash[i] !== dash) {
          el.style.strokeDashoffset = dash;
          prevDash[i] = dash;
        }
        if (prevOp[i] !== op) {
          el.style.opacity = op;
          prevOp[i] = op;
        }
        if (s[4] && d > 0.001 && d < 0.999 && e === 0) {
          tipI = i;
          tipD = d;
        }
      });

      const handEl = sEl[CLOCK_HAND_INDEX];
      if (handEl) handEl.setAttribute("d", handD(t));

      const sa = ease(seg(u, 0.68, 0.74)) * (1 - out);
      stEl.forEach((el, k) => {
        const ph = (t * 0.45 + k * 0.5) % 1;
        el.style.transform = `translate3d(0px, ${(-ph * 6).toFixed(2)}px, 0)`;
        el.style.opacity = ((1 - ph) * 0.75 * sa).toFixed(3);
      });

      if (tip) {
        if (tipI >= 0) {
          const p = sEl[tipI].getPointAtLength(tipD * lens[tipI]);
          tip.setAttribute("cx", p.x.toFixed(2));
          tip.setAttribute("cy", p.y.toFixed(2));
          if (prevTipOp !== "1") {
            tip.setAttribute("opacity", "1");
            prevTipOp = "1";
          }
        } else if (prevTipOp !== "0") {
          tip.setAttribute("opacity", "0");
          prevTipOp = "0";
        }
      }

      fEl.forEach((el, i) => {
        const f = facesSpec[i];
        if (!f) return;
        const flicker = f[5] ? 0.85 + 0.15 * Math.sin(t * 6) : 1;
        const val = (ease(seg(u, f[3], f[4])) * (1 - out) * f[2] * flicker).toFixed(3);
        if (prevFaceOp[i] !== val) {
          el.style.opacity = val;
          prevFaceOp[i] = val;
        }
      });

      nEl.forEach((g, i) => {
        const nodeSpec = NODES[i];
        if (!nodeSpec) return;
        const a = nodeSpec[1];
        const rt = seg(u, a, a + 0.1);
        const c = ease(seg(u, a, a + 0.04)) * (1 - out);
        const pulse = u > 0.8 && !calm ? 0.35 * Math.sin(t * 3 + i) : 0;
        const ringEl = g.children[0] as SVGCircleElement | undefined;
        const coreEl = g.children[1] as SVGCircleElement | undefined;
        if (coreEl) {
          const cr = (2.3 * c + pulse * c).toFixed(2);
          if (prevCoreR[i] !== cr) {
            coreEl.setAttribute("r", cr);
            prevCoreR[i] = cr;
          }
        }
        if (ringEl) {
          const rr = (2 + 9 * rt).toFixed(2);
          const rop = rt > 0 && rt < 1 ? ((1 - rt) * 0.8).toFixed(3) : "0";
          if (prevRingR[i] !== rr) {
            ringEl.setAttribute("r", rr);
            prevRingR[i] = rr;
          }
          if (prevRingOp[i] !== rop) {
            ringEl.style.opacity = rop;
            prevRingOp[i] = rop;
          }
        }
      });
    };

    if (calm) {
      renderFrame(0.84, 0);
      return;
    }

    let rafId = 0;
    let clock = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      const u = (clock % CYCLE) / CYCLE;
      renderFrame(u, clock);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
    // Static geometry specs are module constants; effect runs once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`nova-iso-loader${inline ? " is-inline" : ""}`}
      role="status"
      aria-label={label}
    >
      <div className="nova-iso-stage">
        <svg
          className="nova-iso-svg"
          viewBox="30 24 160 156"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={fgId} cx="50%" cy="50%" r="60%">
              <stop offset="0" stopColor="#34d399" stopOpacity="0.28" />
              <stop offset="1" stopColor="#34d399" stopOpacity="0.02" />
            </radialGradient>
            <linearGradient id={wgId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#34d399" stopOpacity="0" />
              <stop offset="1" stopColor="#34d399" stopOpacity="0.26" />
            </linearGradient>
          </defs>

          <g ref={facesRef}>
            {facesSpec.map((f, idx) => (
              <path key={idx} className="f" d={f[0]} fill={f[1]} />
            ))}
          </g>

          <g ref={strokesRef}>
            {STROKES.map((s, idx) => (
              <path key={idx} className={`s ${s[0]}`} d={s[1]} pathLength={1} />
            ))}
          </g>

          <g ref={steamRef}>
            {[-2, 2].map((o, idx) => (
              <path
                key={idx}
                d={`M${MUG_X + o} ${MUG_Y}q-3 -4 0 -7t0 -7`}
                fill="none"
                stroke="#e5fff5"
                strokeWidth="0.8"
                strokeLinecap="round"
                opacity="0"
              />
            ))}
          </g>

          <g ref={nodesRef}>
            {NODES.map((n, idx) => {
              const [nx, ny] = pt(n[0]).split(" ");
              return (
                <g key={idx}>
                  <circle className="ring" cx={nx} cy={ny} r={0} />
                  <circle className="core" cx={nx} cy={ny} r={0} />
                </g>
              );
            })}
          </g>

          <circle ref={tipRef} className="tip" r={2.3} cx={0} cy={0} opacity={0} />
        </svg>
      </div>
      <p className="nova-iso-cap">{label}</p>
    </div>
  );
}

export function NovaLoadingOverlay({
  visible,
  label = "Merakit kantor virtual 3D",
  contained = false,
}: {
  visible: boolean;
  label?: string;
  contained?: boolean;
}) {
  const [phase, setPhase] = useState<"enter" | "exit" | "done">(() =>
    visible ? "enter" : "done"
  );

  useEffect(() => {
    if (visible) {
      setPhase("enter");
      return;
    }
    if (phase === "done") return;

    setPhase("exit");
    const tDone = window.setTimeout(() => setPhase("done"), 680);
    return () => window.clearTimeout(tDone);
  }, [visible, phase]);

  if (phase === "done") return null;

  return (
    <div
      className={`nova-loading-backdrop${contained ? " is-contained" : ""}${phase === "exit" ? " is-exiting" : ""}`}
      aria-hidden={!visible}
      aria-busy={visible}
      aria-live="polite"
    >
      <NovaIsometricLoader label={label} />
    </div>
  );
}
