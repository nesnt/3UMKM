"use client";

import { useEffect, useState } from "react";
import {
  ensureAgent3DThumbs,
  getCachedAgent3DThumb,
  isAgent3DUnavailable,
} from "./agentThumb3d";
import type { CatalogAgentAvatarSpec } from "./types";

const ALL_CATALOG_IDS = [
  "pemimpin",
  "kasir",
  "akuntan",
  "gudang",
  "penjadwal",
  "copywriter",
  "promo",
  "balas_chat",
  "analis",
];

const ALL_CATALOG_TARGETS = ALL_CATALOG_IDS.flatMap((id) =>
  id === "pemimpin"
    ? [{ id, inactive: false }]
    : [
        { id, inactive: false },
        { id, inactive: true },
      ]
);

export function AgentAvatar({
  spec,
  agentId,
  inactive = false,
}: {
  spec: CatalogAgentAvatarSpec;
  agentId?: string;
  inactive?: boolean;
}) {
  const { skin, hair, style, outfit, acc, accColor } = spec;
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [fallbackSvg, setFallbackSvg] = useState(false);

  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;
    const isInactive = inactive && agentId !== "pemimpin";
    const cached = getCachedAgent3DThumb(agentId, isInactive);
    if (cached) {
      const frame = requestAnimationFrame(() => {
        if (!cancelled) setThumbUrl(cached);
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
      };
    }

    void ensureAgent3DThumbs(ALL_CATALOG_TARGETS).then(() => {
      if (cancelled) return;
      const rendered = getCachedAgent3DThumb(agentId, isInactive);
      if (rendered) {
        setThumbUrl(rendered);
      } else if (isAgent3DUnavailable()) {
        setFallbackSvg(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [agentId, inactive]);

  if (thumbUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={thumbUrl}
        alt=""
        className="ka-avatar-3d"
        loading="lazy"
        decoding="async"
        draggable={false}
        aria-hidden="true"
      />
    );
  }

  if (agentId && !fallbackSvg) {
    return <div className="ka-avatar-skeleton" aria-hidden="true" />;
  }

  return (
    <svg
      viewBox="0 0 200 220"
      preserveAspectRatio="xMidYMax meet"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {style === "long" && (
        <>
          <path d="M62 90C56 130 64 152 74 160L88 140V92Z" fill={hair} />
          <path d="M138 90C144 130 136 152 126 160L112 140V92Z" fill={hair} />
        </>
      )}
      {style === "bob" && (
        <>
          <path d="M60 92C57 126 66 136 82 136V90Z" fill={hair} />
          <path d="M140 92C143 126 134 136 118 136V90Z" fill={hair} />
        </>
      )}
      {style === "bun" && <circle cx="100" cy="40" r="15" fill={hair} />}

      <rect x="90" y="122" width="20" height="38" rx="8" fill={skin} />
      <path d="M26 222C26 178 58 154 100 154C142 154 174 178 174 222Z" fill={outfit} />
      <path d="M84 154L100 176L116 154Z" fill={skin} />

      <circle cx="64" cy="97" r="6.5" fill={skin} />
      <circle cx="136" cy="97" r="6.5" fill={skin} />
      <ellipse cx="100" cy="92" rx="36" ry="38" fill={skin} />

      <path
        d="M63 92C59 58 80 45 100 45C122 45 141 58 137 92C129 77 116 70 100 70C84 70 71 77 63 92Z"
        fill={hair}
      />

      <circle cx="86" cy="95" r="3.4" fill="#1b1b2a" />
      <circle cx="114" cy="95" r="3.4" fill="#1b1b2a" />
      <ellipse cx="78" cy="106" rx="6" ry="3.6" fill="#ff8aa0" opacity=".28" />
      <ellipse cx="122" cy="106" rx="6" ry="3.6" fill="#ff8aa0" opacity=".28" />
      <path
        d="M91 107Q100 115 109 107"
        fill="none"
        stroke="#7a3b2e"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {acc.includes("tie") && (
        <path d="M94 154L106 154L110 190L100 202L90 190Z" fill={accColor} />
      )}
      {acc.includes("glasses") && (
        <>
          <g fill="rgba(255,255,255,.14)" stroke="#e9edff" strokeWidth="2.4">
            <circle cx="86" cy="94" r="10" />
            <circle cx="114" cy="94" r="10" />
          </g>
          <path d="M96 94H104" stroke="#e9edff" strokeWidth="2.4" />
        </>
      )}
      {acc.includes("hardhat") && (
        <>
          <path d="M62 84C62 56 80 45 100 45C120 45 138 56 138 84Z" fill={accColor} />
          <rect x="55" y="81" width="90" height="9" rx="4.5" fill={accColor} />
          <rect x="93" y="43" width="14" height="16" rx="5" fill="rgba(0,0,0,.18)" />
        </>
      )}
      {acc.includes("headset") && (
        <>
          <path
            d="M64 92C62 54 138 54 136 92"
            fill="none"
            stroke={accColor}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect x="57" y="86" width="11" height="24" rx="5.5" fill="#3b4256" />
          <rect x="132" y="86" width="11" height="24" rx="5.5" fill="#3b4256" />
          <path
            d="M63 108Q68 126 90 124"
            fill="none"
            stroke="#3b4256"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="91" cy="124" r="4.5" fill="#3b4256" />
        </>
      )}
      {acc.includes("pencil") && (
        <g transform="rotate(24 136 88)">
          <rect x="134" y="70" width="5" height="30" rx="1.5" fill={accColor} />
          <path d="M134 100H139L136.5 106Z" fill="#f3d9b1" />
        </g>
      )}
      {acc.includes("headband") && (
        <path
          d="M64 80C80 68 120 68 136 80"
          fill="none"
          stroke={accColor}
          strokeWidth="7"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
