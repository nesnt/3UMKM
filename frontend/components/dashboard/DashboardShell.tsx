"use client";

import { AmbientBackdrop } from "./AmbientBackdrop";
import { ClarificationModal } from "./ClarificationModal";
import { CommandPalette } from "./CommandPalette";
import { Content } from "./Content";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { DashboardProvider, useDashboard } from "./DashboardContext";
import { Header } from "./Header";
import { OrchestratorProvider } from "./OrchestratorContext";
import { Sidebar } from "./Sidebar";
import { Toast } from "./Toast";
import { WelcomeSummaryModal } from "./WelcomeSummaryModal";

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
