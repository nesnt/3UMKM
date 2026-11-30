"use client";

import type { User } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  createClient,
  ensureUserBusiness,
  type BusinessRecord,
  type UserProfile,
} from "@/lib/supabase";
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
  user: User | null;
  profile: UserProfile | null;
  business: BusinessRecord | null;
  stockCount: number;
  authLoading: boolean;
  refreshWorkspace: () => Promise<void>;
  refreshStockCount: () => Promise<void>;
  signOut: () => Promise<void>;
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
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<BusinessRecord | null>(null);
  const [stockCount, setStockCount] = useState(0);
  const [authLoading, setAuthLoading] = useState(true);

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

  const businessId = business?.id;
  const refreshStockCount = useCallback(async () => {
    if (!businessId) return;
    const supabase = createClient();
    const { count } = await supabase
      .from("products")
      .select("id", { head: true, count: "exact" })
      .eq("business_id", businessId)
      .eq("item_type", "goods")
      .is("deleted_at", null);
    setStockCount(count ?? 0);
  }, [businessId]);

  const refreshWorkspace = useCallback(async () => {
    const supabase = createClient();
    setAuthLoading(true);
    try {
      const {
        data: { user: currentUser },
      } = await supabase.auth.getUser();

      if (!currentUser) {
        setUser(null);
        setProfile(null);
        setBusiness(null);
        setStockCount(0);
        return;
      }

      setUser(currentUser);
      const ws = await ensureUserBusiness(supabase, currentUser);
      setProfile(ws.profile);
      setBusiness(ws.business);

      const { count } = await supabase
        .from("products")
        .select("id", { head: true, count: "exact" })
        .eq("business_id", ws.business.id)
        .eq("item_type", "goods")
        .is("deleted_at", null);
      setStockCount(count ?? 0);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal memuat data workspace Supabase."
      );
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setBusiness(null);
    setStockCount(0);
    router.push("/auth");
    router.refresh();
  }, [router]);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    const loadInitial = async () => {
      try {
        const {
          data: { user: currentUser },
        } = await supabase.auth.getUser();

        if (!active) return;
        if (!currentUser) {
          setUser(null);
          setProfile(null);
          setBusiness(null);
          setStockCount(0);
          return;
        }

        setUser(currentUser);
        const ws = await ensureUserBusiness(supabase, currentUser);
        if (!active) return;
        setProfile(ws.profile);
        setBusiness(ws.business);

        const { count } = await supabase
          .from("products")
          .select("id", { head: true, count: "exact" })
          .eq("business_id", ws.business.id)
          .eq("item_type", "goods")
          .is("deleted_at", null);
        if (active) setStockCount(count ?? 0);
      } catch (err) {
        if (active) {
          showToast(
            err instanceof Error
              ? err.message
              : "Gagal memuat data workspace Supabase."
          );
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    void loadInitial();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        void loadInitial();
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setProfile(null);
        setBusiness(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [showToast]);

  const triggerRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    setLoading(true);
    void refreshWorkspace();
    refreshTimerRef.current = setTimeout(() => {
      setLoading(false);
      showToast("Data workspace disinkronkan.");
    }, 550);
  }, [refreshWorkspace, showToast]);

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
            logs: `[Just now] Manual redeploy triggered\n[Just now] Build succeeded in ${item.duration}s\n[Just now] Live at https://${item.domain}`,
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
        user,
        profile,
        business,
        stockCount,
        authLoading,
        refreshWorkspace,
        refreshStockCount,
        signOut,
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
