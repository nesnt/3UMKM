"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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

function DashboardLoadingGate() {
  const pathname = usePathname();
  const { authLoading } = useDashboard();
  const { initialLoading } = useOrchestrator();
  const needsOffice3d = pathname === "/dashboard";
  const [ready3dPath, setReady3dPath] = useState<string | null>(null);

  useEffect(() => {
    if (!needsOffice3d) {
      const raf = window.requestAnimationFrame(() => setReady3dPath(null));
      return () => window.cancelAnimationFrame(raf);
    }
    const markReady = () => setReady3dPath("/dashboard");
    window.addEventListener("nova:3d-ready", markReady);
    const fallback = window.setTimeout(markReady, 4500);
    return () => {
      window.removeEventListener("nova:3d-ready", markReady);
      window.clearTimeout(fallback);
    };
  }, [needsOffice3d]);

  const isWaiting3d = needsOffice3d && ready3dPath !== "/dashboard";
  const visible = authLoading || initialLoading || isWaiting3d;

  return (
    <NovaLoadingOverlay
      visible={visible}
      label={isWaiting3d ? "Merakit kantor virtual 3D" : "Menyiapkan workspace Nova"}
    />
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { sidebarCollapsed, sidebarOpen } = useDashboard();

  return (
    <div
      className={`app-shell${sidebarCollapsed ? " is-sidebar-collapsed" : ""}${sidebarOpen ? " is-sidebar-open" : ""}`}
    >
      <Sidebar />

      <div className="workspace-col">
        <Header />
        <Content>{children}</Content>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardProvider>
      <OrchestratorProvider>
        <a className="skip-link" href="#main-workspace">
          Skip to dashboard content
        </a>

        <AmbientBackdrop />

        <DashboardLoadingGate />

        <ShellFrame>{children}</ShellFrame>

        <CreateProjectDialog />
        <CommandPalette />
        <WelcomeSummaryModal />
        <ClarificationModal />
        <Toast />
      </OrchestratorProvider>
    </DashboardProvider>
  );
}
