"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { AGEN, LAPORAN, PEMIMPIN_AGEN } from "@/components/office/config";
import { officeDesks } from "@/components/office/office";
import type { CameraMode, FocusPoint } from "@/components/office/OfficeScene";
import { NovaIsometricLoader } from "@/components/ui/NovaLoadingOverlay";

const OfficeScene = dynamic(() => import("@/components/office/OfficeScene"), {
  ssr: false,
  loading: () => (
    <div className="nl-office-fallback" aria-hidden="true">
      <NovaIsometricLoader inline label="Menyiapkan kantor 3D…" />
    </div>
  ),
});

interface LandingOfficePreviewProps {
  mode: "hero" | "explore";
  externalZoom?: number;
  onZoomChange?: (zoom: number) => void;
  focusPoint?: FocusPoint | null;
  onReady?: () => void;
}

const PREVIEW_AGENTS = [PEMIMPIN_AGEN, ...AGEN];

export function LandingOfficePreview({
  mode,
  externalZoom,
  onZoomChange,
  focusPoint,
  onReady,
}: LandingOfficePreviewProps) {
  const [cameraMode, setCameraMode] = useState<CameraMode>(
    mode === "hero" ? "otomatis" : "bebas"
  );
  const [failed, setFailed] = useState(false);
  const [mounted, setMounted] = useState(mode === "hero");

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const anchorsRef = useRef<Map<string, HTMLElement>>(new Map());
  const boardAnchorRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (mounted) return;
    const node = sentinelRef.current;
    if (!node) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setMounted(true);
          io.disconnect();
        }
      },
      { rootMargin: "450px 0px" }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [mounted]);

  const desks = useMemo(
    () => officeDesks(3, "10:15", true, PREVIEW_AGENTS, LAPORAN),
    []
  );

  if (failed) {
    onReady?.();
    return (
      <div className="nl-office-fallback">
        Pratinjau 3D tidak tersedia pada perangkat ini.
      </div>
    );
  }

  if (!mounted) {
    return (
      <div ref={sentinelRef} className="nl-office-fallback" aria-hidden="true">
        <NovaIsometricLoader inline label="Menyiapkan kantor 3D…" />
      </div>
    );
  }

  return (
    <OfficeScene
      desks={desks}
      night={false}
      phase="siang"
      cameraMode={cameraMode}
      onCameraModeChange={setCameraMode}
      boardCount={3}
      anchors={anchorsRef}
      boardAnchor={boardAnchorRef}
      cinematic={mode === "hero"}
      gentleOrbit={mode === "hero"}
      embedded
      allowWheelZoom={mode === "explore"}
      externalZoom={externalZoom}
      onZoomChange={onZoomChange}
      focusPoint={focusPoint}
      onReady={onReady}
      onFail={() => {
        setFailed(true);
        onReady?.();
      }}
    />
  );
}
