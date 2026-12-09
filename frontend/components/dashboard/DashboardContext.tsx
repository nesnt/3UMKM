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
import {
  dismissWelcomeModalInDatabase,
  getBusinessTypeByTemplateId,
  markWelcomeModalDismissedLocally,
} from "@/lib/supabase/auth-service";
import type { BusinessTypeKind } from "@/lib/supabase/types";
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
  businessType: BusinessTypeKind | null;
  stockCount: number;
  dataSyncTick: number;
  authLoading: boolean;
  refreshWorkspace: () => Promise<void>;
  refreshStockCount: () => Promise<void>;
  dismissWelcomeModal: () => Promise<void>;
  bumpDataSync: () => void;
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
  const [businessType, setBusinessType] = useState<BusinessTypeKind | null>(null);
  const [stockCount, setStockCount] = useState(0);
  const [dataSyncTick, setDataSyncTick] = useState(0);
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
  const bumpDataSync = useCallback(() => {
    setDataSyncTick((c) => c + 1);
  }, []);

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

  useEffect(() => {
    if (!businessId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`products_count_${businessId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "products",
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          void refreshStockCount();
          setDataSyncTick((c) => c + 1);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
          filter: `business_id=eq.${businessId}`,
        },
        () => {
          setDataSyncTick((c) => c + 1);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [businessId, refreshStockCount]);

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
        setBusinessType(null);
        setStockCount(0);
        return;
      }

      setUser(currentUser);
      const ws = await ensureUserBusiness(supabase, currentUser);
      const resolvedType = await getBusinessTypeByTemplateId(
        ws.business.template_id
      );
      setProfile(ws.profile);
      setBusiness(ws.business);
      setBusinessType(resolvedType);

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

  const currentBusinessId = business?.id;
  const isDemoProfile = profile?.is_demo;
  const dismissWelcomeModal = useCallback(async () => {
    if (!currentBusinessId) return;
    const optimisticTs = new Date().toISOString();
    setBusiness((prev) =>
      prev ? { ...prev, welcome_dismissed_at: optimisticTs } : prev
    );
    markWelcomeModalDismissedLocally(currentBusinessId);
    if (isDemoProfile) {
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem("nova_demo_welcome_dismissed", "1");
      }
      return;
    }
    try {
      const savedTs = await dismissWelcomeModalInDatabase(currentBusinessId);
      setBusiness((prev) =>
        prev ? { ...prev, welcome_dismissed_at: savedTs } : prev
      );
    } catch {
      // Persistent localStorage flag keeps modal dismissed while DB catches up
    }
  }, [currentBusinessId, isDemoProfile]);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem("nova_demo_welcome_dismissed");
      window.sessionStorage.removeItem("nova_user_summary");
    }
    setUser(null);
    setProfile(null);
    setBusiness(null);
    setBusinessType(null);
    setStockCount(0);
    if (typeof window !== "undefined") {
      window.location.replace("/auth");
    } else {
      router.replace("/auth");
      router.refresh();
    }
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
          setBusinessType(null);
          setStockCount(0);
          if (typeof window !== "undefined") {
            window.location.replace("/auth");
          }
          return;
        }

        setUser(currentUser);
        const ws = await ensureUserBusiness(supabase, currentUser);
        if (!active) return;
        const resolvedType = await getBusinessTypeByTemplateId(
          ws.business.template_id
        );
        if (!active) return;
        setProfile(ws.profile);
        setBusiness(ws.business);
        setBusinessType(resolvedType);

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
      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED" ||
        event === "INITIAL_SESSION"
      ) {
        void loadInitial();
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setProfile(null);
        setBusiness(null);
        setBusinessType(null);
        setStockCount(0);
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
    setDataSyncTick((c) => c + 1);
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
      if (typeof e.key !== "string") return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === "k") {
        e.preventDefault();
        setCmdDialogOpen((prev) => !prev);
      } else if (
        key === "r" &&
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
        businessType,
        stockCount,
        dataSyncTick,
        authLoading,
        refreshWorkspace,
        refreshStockCount,
        dismissWelcomeModal,
        bumpDataSync,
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
