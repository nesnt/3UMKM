"use client";

import { useEffect, useRef } from "react";

export function AmbientBackdrop() {
  const waveRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const waveEl = waveRef.current;
    if (!waveEl) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let raf: number | null = null;

    const step = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      waveEl.style.setProperty("--px", `${cx.toFixed(2)}px`);
      waveEl.style.setProperty("--py", `${cy.toFixed(2)}px`);
      if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
        raf = requestAnimationFrame(step);
      } else {
        raf = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion.matches) return;
      tx = -(e.clientX / window.innerWidth - 0.5) * 16;
      ty = -(e.clientY / window.innerHeight - 0.5) * 12;
      if (!raf) raf = requestAnimationFrame(step);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="ambient-stage" aria-hidden="true">
      <svg
        ref={waveRef}
        className="ambient-wave"
        id="ambient-wave"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMaxYMax slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="dash-clip-back">
            <path d="M 420 900 C 610 825, 720 615, 860 400 C 1005 185, 1185 95, 1440 190 L 1440 900 Z" />
          </clipPath>
          <clipPath id="dash-clip-front">
            <path d="M 420 900 C 680 785, 1020 465, 1440 445 L 1440 900 Z" />
          </clipPath>
          <radialGradient
            id="dash-back-light"
            gradientUnits="userSpaceOnUse"
            cx="810"
            cy="560"
            r="520"
            fx="760"
            fy="610"
          >
            <stop offset="0%" stopColor="#e9eeff" stopOpacity="0.76" />
            <stop offset="28%" stopColor="#aeb7d4" stopOpacity="0.46" />
            <stop offset="56%" stopColor="#4e5670" stopOpacity="0.26" />
            <stop offset="85%" stopColor="#191d27" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#12141b" />
          </radialGradient>
          <linearGradient
            id="dash-rim"
            gradientUnits="userSpaceOnUse"
            x1="420"
            y1="900"
            x2="1440"
            y2="210"
          >
            <stop offset="0%" stopColor="#9ca5bf" stopOpacity="0.35" />
            <stop offset="35%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="72%" stopColor="#b7c0d9" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#5d6478" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient
            id="dash-front-fill"
            gradientUnits="userSpaceOnUse"
            x1="820"
            y1="500"
            x2="1380"
            y2="900"
          >
            <stop offset="0%" stopColor="#222734" />
            <stop offset="50%" stopColor="#13161e" />
            <stop offset="100%" stopColor="#2d3445" />
          </linearGradient>
          <filter
            id="dash-blur-lg"
            x="-25%"
            y="-25%"
            width="150%"
            height="150%"
          >
            <feGaussianBlur stdDeviation="42" />
          </filter>
          <filter
            id="dash-blur-sm"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feGaussianBlur stdDeviation="12" />
          </filter>
        </defs>

        <ellipse
          cx="180"
          cy="120"
          rx="340"
          ry="220"
          fill="#8994b8"
          opacity="0.16"
          filter="url(#dash-blur-lg)"
        />
        <ellipse
          cx="920"
          cy="520"
          rx="310"
          ry="220"
          fill="#a8b4d8"
          opacity="0.22"
          filter="url(#dash-blur-lg)"
        />

        <g clipPath="url(#dash-clip-back)">
          <rect
            x="400"
            y="100"
            width="1040"
            height="800"
            fill="url(#dash-back-light)"
          />
          <path
            d="M 420 900 C 680 785, 1020 465, 1440 445"
            fill="none"
            stroke="#eef2ff"
            strokeWidth="34"
            opacity="0.52"
            filter="url(#dash-blur-sm)"
          />
        </g>
        <path
          d="M 420 900 C 610 825, 720 615, 860 400 C 1005 185, 1185 95, 1440 190"
          fill="none"
          stroke="url(#dash-rim)"
          strokeWidth="2.2"
        />

        <g clipPath="url(#dash-clip-front)">
          <rect
            x="400"
            y="420"
            width="1040"
            height="480"
            fill="url(#dash-front-fill)"
          />
        </g>
        <path
          d="M 420 900 C 680 785, 1020 465, 1440 445"
          fill="none"
          stroke="url(#dash-rim)"
          strokeWidth="2.4"
        />
      </svg>
    </div>
  );
}
