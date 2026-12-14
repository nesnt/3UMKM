"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { NovaLoadingOverlay } from "@/components/ui/NovaLoadingOverlay";
import { AmbientBackdrop } from "./AmbientBackdrop";
import { ClarificationModal } from "./ClarificationModal";
import { CommandPalette } from "./CommandPalette";
import { Content } from "./Content";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { DashboardProvider, useDashboard } from "./DashboardContext";
import { Header } from "./Header";
import { OrchestratorProvider, useOrchestrator } from "./OrchestratorContext";
import { Sidebar } from "./Sidebar";
import { Toast } from "./Toast";
import { WelcomeSummaryModal } from "./WelcomeSummaryModal";

function DashboardBootGate({
  children,
  routeLoading,
  onRouteStateChange,
}: {
  children: React.ReactNode;
  routeLoading: boolean;
  onRouteStateChange: (loading: boolean, allowMount: boolean) => void;
}) {
  const pathname = usePathname();
  const { authLoading } = useDashboard();
  const { initialLoading } = useOrchestrator();

  const [renderContent, setRenderContent] = useState(false);
  const [pageAssetsReady, setPageAssetsReady] = useState(false);
  const [office3dReady, setOffice3dReady] = useState(false);
  const [hasBooted, setHasBooted] = useState(false);
  const [prevPath, setPrevPath] = useState(pathname);

  const needsOffice3d = pathname === "/dashboard";

  // Saat klik/kembali ke /dashboard setelah boot awal, aktifkan loading state dulu sebelum render ulang 3D.
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    if (hasBooted && pathname === "/dashboard") {
      onRouteStateChange(true, false);
    } else {
      onRouteStateChange(false, true);
    }
  }

  // Prioritaskan render loading state dulu agar animasi sempat berjalan mulus sebelum mount konten dashboard di latar belakang.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRenderContent(true);
    }, 6200);
    return () => window.clearTimeout(timer);
  }, []);

  // Tunggu seluruh dokumen, font, dan frame render dashboard selesai di latar belakang.
  useEffect(() => {
    if (!renderContent || hasBooted) return;
    let cancelled = false;

    const markReady = () => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (!cancelled) setPageAssetsReady(true);
      });
    };

    const waitForPage = async () => {
      if (document.readyState !== "complete") {
        await new Promise<void>((resolve) => {
          window.addEventListener("load", () => resolve(), { once: true });
        });
      }
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => {});
      }
      markReady();
    };

    void waitForPage();

    const fallback = window.setTimeout(() => {
      if (!cancelled) {
        setOffice3dReady(true);
        setPageAssetsReady(true);
      }
    }, 8000);

    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [renderContent, hasBooted]);

  // Tunggu scene 3D siap hanya pada saat initial load/reload di /dashboard.
  useEffect(() => {
    if (hasBooted || !renderContent || !needsOffice3d) return;
    const markReady = () => setOffice3dReady(true);
    window.addEventListener("nova:3d-ready", markReady);
    const fallback = window.setTimeout(markReady, 8000);
    return () => {
      window.removeEventListener("nova:3d-ready", markReady);
      window.clearTimeout(fallback);
    };
  }, [hasBooted, renderContent, needsOffice3d]);

  const isWaiting3d = !hasBooted && needsOffice3d && !office3dReady;
  const isBootReady =
    renderContent &&
    pageAssetsReady &&
    !authLoading &&
    !initialLoading &&
    (!needsOffice3d || office3dReady);

  useEffect(() => {
    if (hasBooted || !isBootReady) return;
    const raf = window.requestAnimationFrame(() => setHasBooted(true));
    return () => window.cancelAnimationFrame(raf);
  }, [hasBooted, isBootReady]);

  // Prioritaskan render loading overlay dulu di frame 3D, baru mount ulang scene 3D dan tunggu min 6.3 detik + 3D siap.
  useEffect(() => {
    if (!hasBooted || !routeLoading || pathname !== "/dashboard") return;

    let minElapsed = false;
    let sceneReady = false;
    let fallbackTimer = 0;

    const tryFinish = () => {
      if (minElapsed && sceneReady) {
        onRouteStateChange(false, true);
      }
    };

    const mountTimer = window.setTimeout(() => {
      onRouteStateChange(true, true);
      fallbackTimer = window.setTimeout(() => {
        sceneReady = true;
        tryFinish();
      }, 8000);
    }, 6200);

    const minTimer = window.setTimeout(() => {
      minElapsed = true;
      tryFinish();
    }, 6300);

    const markSceneReady = () => {
      sceneReady = true;
      tryFinish();
    };

    window.addEventListener("nova:3d-ready", markSceneReady);

    return () => {
      window.clearTimeout(mountTimer);
      window.clearTimeout(minTimer);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener("nova:3d-ready", markSceneReady);
    };
  }, [hasBooted, routeLoading, pathname, onRouteStateChange]);

  return (
    <>
      <NovaLoadingOverlay
        visible={!hasBooted}
        label={isWaiting3d ? "Merakit kantor virtual 3D" : "Menyiapkan workspace Nova"}
      />
      {renderContent && children}
    </>
  );
}

function ShellFrame({
  children,
  routeLoading,
  allowOfficeMount,
}: {
  children: React.ReactNode;
  routeLoading: boolean;
  allowOfficeMount: boolean;
}) {
  const { sidebarCollapsed, sidebarOpen } = useDashboard();
  const pathname = usePathname();
  const shouldRenderContent = pathname !== "/dashboard" || allowOfficeMount;

  return (
    <div
      className={`app-shell${sidebarCollapsed ? " is-sidebar-collapsed" : ""}${sidebarOpen ? " is-sidebar-open" : ""}`}
    >
      <Sidebar />

      <div className="workspace-col">
        <Header />
        <div className={`workspace-stage${routeLoading ? " is-transitioning" : ""}`}>
          <NovaLoadingOverlay
            visible={routeLoading}
            label="Merakit kantor virtual 3D"
            contained
          />
          {shouldRenderContent && <Content>{children}</Content>}
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [routeLoading, setRouteLoading] = useState(false);
  const [allowOfficeMount, setAllowOfficeMount] = useState(true);

  const handleRouteStateChange = useCallback((loading: boolean, allowMount: boolean) => {
    setRouteLoading(loading);
    setAllowOfficeMount(allowMount);
  }, []);

  return (
    <DashboardProvider>
      <OrchestratorProvider>
        <a className="skip-link" href="#main-workspace">
          Skip to dashboard content
        </a>

        <AmbientBackdrop />

        <DashboardBootGate
          routeLoading={routeLoading}
          onRouteStateChange={handleRouteStateChange}
        >
          <ShellFrame routeLoading={routeLoading} allowOfficeMount={allowOfficeMount}>
            {children}
          </ShellFrame>

          <CreateProjectDialog />
          <CommandPalette />
          <WelcomeSummaryModal />
          <ClarificationModal />
          <Toast />
        </DashboardBootGate>
      </OrchestratorProvider>
    </DashboardProvider>
  );
}
