"use client";

import { AmbientBackdrop } from "./AmbientBackdrop";
import { CommandPalette } from "./CommandPalette";
import { Content } from "./Content";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { DashboardProvider } from "./DashboardContext";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Toast } from "./Toast";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardProvider>
      <a className="skip-link" href="#main-workspace">
        Skip to dashboard content
      </a>

      <AmbientBackdrop />

      <div className="app-shell">
        <Sidebar />

        <div className="workspace-col">
          <Header />
          <Content>{children}</Content>
        </div>
      </div>

      <CreateProjectDialog />
      <CommandPalette />
      <Toast />
    </DashboardProvider>
  );
}
