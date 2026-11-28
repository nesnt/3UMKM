"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { INITIAL_PROJECTS } from "./data";
import type { ProjectEnvironment, ProjectItem } from "./types";

interface ToastState {
  message: string;
  visible: boolean;
  undoHandler: (() => void) | null;
}

interface CreateProjectInput {
  name: string;
  env: ProjectEnvironment;
  branch: string;
}

interface DashboardContextValue {
  projects: ProjectItem[];
  loading: boolean;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  createDialogOpen: boolean;
  cmdDialogOpen: boolean;
  toast: ToastState;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  toggleSidebarCollapsed: () => void;
  openCreateDialog: () => void;
  closeCreateDialog: () => void;
  openCmdDialog: () => void;
  closeCmdDialog: () => void;
  triggerRefresh: () => void;
  showToast: (message: string, undoHandler?: () => void) => void;
  hideToast: () => void;
  createProject: (input: CreateProjectInput) => ProjectItem;
  redeployProject: (id: string) => void;
  togglePauseProject: (id: string) => void;
  deleteProject: (id: string) => void;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [projects, setProjects] = useState<ProjectItem[]>(INITIAL_PROJECTS);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [cmdDialogOpen, setCmdDialogOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>({
    message: "",
    visible: false,
    undoHandler: null,
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideToast = useCallback(() => {
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  const showToast = useCallback(
    (message: string, undoHandler?: () => void) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({
        message,
        visible: true,
        undoHandler: undoHandler ?? null,
      });
      toastTimerRef.current = setTimeout(() => {
        setToast((prev) => ({ ...prev, visible: false }));
      }, 5200);
    },
    []
  );

  const triggerRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    setLoading(true);
    refreshTimerRef.current = setTimeout(() => {
      setLoading(false);
      showToast("Workspace telemetry synced.");
    }, 550);
  }, [showToast]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const openCreateDialog = useCallback(() => setCreateDialogOpen(true), []);
  const closeCreateDialog = useCallback(() => setCreateDialogOpen(false), []);
  const openCmdDialog = useCallback(() => setCmdDialogOpen(true), []);
  const closeCmdDialog = useCallback(() => setCmdDialogOpen(false), []);

  const createProject = useCallback(
    ({ name, env, branch }: CreateProjectInput): ProjectItem => {
      const created: ProjectItem = {
        id: `prj-${Date.now()}`,
        name,
        domain: `${name}.nova.app`,
        env,
        region: "sin-01",
        status: "building",
        branch: branch || "main",
        commit: Math.random().toString(16).slice(2, 9),
        duration: 28,
        requests: 0,
        updatedMins: 0,
        logs: `[Just now] Initializing workspace repository ${name}@${branch || "main"}\n[Just now] Building container image for ${env}…`,
      };
      setProjects((prev) => [created, ...prev]);
      showToast(`Started deployment for ${created.name}.`);
      return created;
    },
    [showToast]
  );

  const redeployProject = useCallback(
    (id: string) => {
      let target: ProjectItem | undefined;
      setProjects((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          target = item;
          return {
            ...item,
            status: "live",
            updatedMins: 0,
            logs: `[Just now] Manual redeploy triggered by Raka Pratama\n[Just now] Build succeeded in ${item.duration}s\n[Just now] Live at https://${item.domain}`,
          };
        })
      );
      if (target) {
        showToast(`Redeployed ${target.name} to ${target.env}.`);
      }
    },
    [showToast]
  );

  const togglePauseProject = useCallback(
    (id: string) => {
      let nextStatus: ProjectItem["status"] = "paused";
      let projectName = "";
      setProjects((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          nextStatus = item.status === "paused" ? "live" : "paused";
          projectName = item.name;
          return { ...item, status: nextStatus };
        })
      );
      if (projectName) {
        showToast(
          nextStatus === "paused"
            ? `Paused ${projectName}.`
            : `Resumed ${projectName}.`
        );
      }
    },
    [showToast]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setProjects((prev) => {
        const idx = prev.findIndex((item) => item.id === id);
        if (idx === -1) return prev;
        const removed = prev[idx];
        const next = [...prev];
        next.splice(idx, 1);

        showToast(`Deleted ${removed.name}.`, () => {
          setProjects((current) => {
            if (current.some((p) => p.id === removed.id)) return current;
            const restored = [...current];
            restored.splice(Math.min(idx, restored.length), 0, removed);
            return restored;
          });
        });

        return next;
      });
    },
    [showToast]
  );

  // Global keyboard shortcuts: Ctrl+K / Cmd+K and R
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdDialogOpen((prev) => !prev);
      } else if (
        e.key.toLowerCase() === "r" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          document.activeElement?.tagName ?? ""
        )
      ) {
        triggerRefresh();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerRefresh]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        projects,
        loading,
        sidebarOpen,
        sidebarCollapsed,
        createDialogOpen,
        cmdDialogOpen,
        toast,
        setSidebarOpen,
        toggleSidebar,
        toggleSidebarCollapsed,
        openCreateDialog,
        closeCreateDialog,
        openCmdDialog,
        closeCmdDialog,
        triggerRefresh,
        showToast,
        hideToast,
        createProject,
        redeployProject,
        togglePauseProject,
        deleteProject,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return ctx;
}
