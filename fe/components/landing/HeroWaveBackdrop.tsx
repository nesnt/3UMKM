"use client";

import { useEffect, useRef } from "react";

export function HeroWaveBackdrop() {
  const waveRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const waveSvg = waveRef.current;
    if (!waveSvg) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId: number | null = null;

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      waveSvg.style.setProperty("--parallax-x", `${currentX.toFixed(2)}px`);
      waveSvg.style.setProperty("--parallax-y", `${currentY.toFixed(2)}px`);

      if (
        Math.abs(targetX - currentX) > 0.05 ||
        Math.abs(targetY - currentY) > 0.05
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion.matches) return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetX = -nx * 14;
      targetY = -ny * 10;
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="wave-canvas-layer" aria-hidden="true">
      <svg
        ref={waveRef}
        className="wave-svg"
        id="nova-wave"
        viewBox="0 0 766 423"
        preserveAspectRatio="xMaxYMax meet"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="clip-back-shell">
            <path d="M 314 423 C 390 395, 430 305, 485 206 C 542 114, 638 66, 766 107 L 766 423 Z" />
          </clipPath>

          <clipPath id="clip-front-shell">
            <path d="M 314 423 C 425 372, 575 228, 766 218 L 766 423 Z" />
          </clipPath>

          <radialGradient
            id="back-shell-light"
            gradientUnits="userSpaceOnUse"
            cx="462"
            cy="274"
            r="245"
            fx="438"
            fy="298"
            gradientTransform="translate(462 274) rotate(-32) scale(0.92 1.18) translate(-462 -274)"
          >
            <stop offset="0%" stopColor="#f2f5ff" />
            <stop offset="16%" stopColor="#d7ddf2" />
            <stop offset="34%" stopColor="#aeb5cc" />
            <stop offset="50%" stopColor="#878ea6" />
            <stop offset="65%" stopColor="#454b5e" />
            <stop offset="79%" stopColor="#20242f" />
            <stop offset="91%" stopColor="#181c25" />
            <stop offset="100%" stopColor="#151820" />
          </radialGradient>

          <linearGradient
            id="back-shell-depth"
            gradientUnits="userSpaceOnUse"
            x1="505"
            y1="155"
            x2="755"
            y2="205"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="42%" stopColor="#161922" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#13161e" stopOpacity="0.78" />
          </linearGradient>

          <linearGradient
            id="upper-inner-glow"
            gradientUnits="userSpaceOnUse"
            x1="330"
            y1="415"
            x2="745"
            y2="105"
          >
            <stop offset="0%" stopColor="#dce2f5" stopOpacity="0.25" />
            <stop offset="28%" stopColor="#eef2ff" stopOpacity="0.78" />
            <stop offset="54%" stopColor="#dbe1f4" stopOpacity="0.45" />
            <stop offset="74%" stopColor="#9ca3b8" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#6b7285" stopOpacity="0.02" />
          </linearGradient>

          <linearGradient
            id="lower-bounce-glow"
            gradientUnits="userSpaceOnUse"
            x1="314"
            y1="423"
            x2="766"
            y2="218"
          >
            <stop offset="0%" stopColor="#d5dcf2" stopOpacity="0.35" />
            <stop offset="24%" stopColor="#f2f6ff" stopOpacity="0.92" />
            <stop offset="46%" stopColor="#ffffff" stopOpacity="0.88" />
            <stop offset="68%" stopColor="#b8c0d8" stopOpacity="0.32" />
            <stop offset="86%" stopColor="#6f778e" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#3c4254" stopOpacity="0.03" />
          </linearGradient>

          <linearGradient
            id="upper-rim-grad"
            gradientUnits="userSpaceOnUse"
            x1="320"
            y1="418"
            x2="766"
            y2="107"
          >
            <stop offset="0%" stopColor="#9ca3b8" stopOpacity="0.55" />
            <stop offset="18%" stopColor="#e5eafc" stopOpacity="0.96" />
            <stop offset="42%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="68%" stopColor="#d8ddf0" stopOpacity="0.92" />
            <stop offset="86%" stopColor="#9da3b5" stopOpacity="0.76" />
            <stop offset="100%" stopColor="#646a7a" stopOpacity="0.46" />
          </linearGradient>

          <linearGradient
            id="front-shell-body"
            gradientUnits="userSpaceOnUse"
            x1="490"
            y1="255"
            x2="735"
            y2="423"
          >
            <stop offset="0%" stopColor="#212631" />
            <stop offset="22%" stopColor="#171b23" />
            <stop offset="58%" stopColor="#14171e" />
            <stop offset="86%" stopColor="#1c202a" />
            <stop offset="100%" stopColor="#313746" />
          </linearGradient>

          <radialGradient
            id="front-bottom-bounce"
            gradientUnits="userSpaceOnUse"
            cx="752"
            cy="415"
            r="138"
          >
            <stop offset="0%" stopColor="#454d60" stopOpacity="0.52" />
            <stop offset="52%" stopColor="#272d3a" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#14171e" stopOpacity="0" />
          </radialGradient>

          <radialGradient
            id="front-edge-sheen"
            gradientUnits="userSpaceOnUse"
            cx="468"
            cy="336"
            r="130"
          >
            <stop offset="0%" stopColor="#5d667d" stopOpacity="0.24" />
            <stop offset="45%" stopColor="#262c38" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#151820" stopOpacity="0" />
          </radialGradient>

          <linearGradient
            id="lower-rim-grad"
            gradientUnits="userSpaceOnUse"
            x1="314"
            y1="423"
            x2="766"
            y2="218"
          >
            <stop offset="0%" stopColor="#b4bcd2" stopOpacity="0.75" />
            <stop offset="16%" stopColor="#eef2ff" stopOpacity="0.98" />
            <stop offset="38%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="60%" stopColor="#e3e9fa" stopOpacity="0.94" />
            <stop offset="78%" stopColor="#aeb4c7" stopOpacity="0.78" />
            <stop offset="92%" stopColor="#808698" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#616778" stopOpacity="0.48" />
          </linearGradient>

          <linearGradient
            id="front-under-rim"
            gradientUnits="userSpaceOnUse"
            x1="314"
            y1="423"
            x2="766"
            y2="218"
          >
            <stop offset="0%" stopColor="#8a92aa" stopOpacity="0.32" />
            <stop offset="36%" stopColor="#9ca5bf" stopOpacity="0.42" />
            <stop offset="68%" stopColor="#5d6478" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#3a4050" stopOpacity="0.06" />
          </linearGradient>

          <filter id="glow-outer" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="24" />
          </filter>

          <filter
            id="glow-medium"
            x="-20%"
            y="-20%"
            width="140%"
            height="140%"
          >
            <feGaussianBlur stdDeviation="10" />
          </filter>

          <filter id="glow-tight" x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation="3.4" />
          </filter>
        </defs>

        {/* 1. Ambient Halo Behind Upper Wave Crest */}
        <path
          d="M 326 420 C 394 388, 434 302, 488 206 C 544 114, 636 72, 766 108"
          fill="none"
          stroke="url(#upper-inner-glow)"
          strokeWidth="34"
          strokeLinecap="round"
          opacity="0.28"
          filter="url(#glow-outer)"
        />
        <ellipse
          cx="468"
          cy="288"
          rx="118"
          ry="92"
          fill="#6e7794"
          opacity="0.15"
          filter="url(#glow-outer)"
        />

        {/* 2. Back Shell (Upper Luminous Dome) */}
        <g clipPath="url(#clip-back-shell)">
          <rect
            x="300"
            y="70"
            width="470"
            height="360"
            fill="url(#back-shell-light)"
          />
          <rect
            x="300"
            y="70"
            width="470"
            height="360"
            fill="url(#back-shell-depth)"
          />

          <path
            d="M 314 423 C 390 395, 430 305, 485 206 C 542 114, 638 66, 766 107"
            fill="none"
            stroke="url(#upper-inner-glow)"
            strokeWidth="14"
            filter="url(#glow-medium)"
          />

          <path
            d="M 314 423 C 425 372, 575 228, 766 218"
            fill="none"
            stroke="url(#lower-bounce-glow)"
            strokeWidth="22"
            filter="url(#glow-medium)"
          />
          <path
            d="M 314 423 C 425 372, 575 228, 766 218"
            fill="none"
            stroke="url(#lower-bounce-glow)"
            strokeWidth="9"
            filter="url(#glow-tight)"
          />
        </g>

        <path
          d="M 314 423 C 390 395, 430 305, 485 206 C 542 114, 638 66, 766 107"
          fill="none"
          stroke="url(#upper-rim-grad)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />

        {/* 3. Front Shell (Lower Obsidian Sweeping Ribbon) */}
        <g clipPath="url(#clip-front-shell)">
          <rect
            x="300"
            y="210"
            width="470"
            height="220"
            fill="url(#front-shell-body)"
          />
          <rect
            x="300"
            y="210"
            width="470"
            height="220"
            fill="url(#front-edge-sheen)"
          />
          <rect
            x="300"
            y="210"
            width="470"
            height="220"
            fill="url(#front-bottom-bounce)"
          />

          <path
            d="M 314 423 C 425 372, 575 228, 766 218"
            fill="none"
            stroke="url(#front-under-rim)"
            strokeWidth="8"
            filter="url(#glow-tight)"
          />
        </g>

        <path
          d="M 314 423 C 425 372, 575 228, 766 218"
          fill="none"
          stroke="url(#lower-bounce-glow)"
          strokeWidth="4.5"
          opacity="0.45"
          filter="url(#glow-tight)"
        />
        <path
          d="M 314 423 C 425 372, 575 228, 766 218"
          fill="none"
          stroke="url(#lower-rim-grad)"
          strokeWidth="1.95"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
