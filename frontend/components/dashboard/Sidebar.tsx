"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SignOutConfirmDialog } from "@/components/auth/SignOutConfirmDialog";
import {
  getCachedUserWorkspaceSummary,
  getCurrentUserWorkspaceSummary,
  type UserWorkspaceSummary,
} from "@/lib/supabase/auth-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useDashboard } from "./DashboardContext";
import { getSectionByPathname, SECTION_META } from "./data";
import { useOrchestrator } from "./OrchestratorContext";

export function Sidebar() {
  const pathname = usePathname();
  const {
    sidebarOpen,
    sidebarCollapsed,
    setSidebarOpen,
    user,
    profile,
    business,
    businessType,
    stockCount,
    authLoading,
    signOut,
  } = useDashboard();
  const { activeAgentCount, pendingTaskCount } = useOrchestrator();
  const activeSection = getSectionByPathname(pathname);
  const [userSummary, setUserSummary] = useState<UserWorkspaceSummary | null>(
    null
  );
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const updateScrollIndicators = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const { scrollTop, scrollHeight, clientHeight } = nav;
    setCanScrollUp(scrollTop > 6);
    setCanScrollDown(scrollTop + clientHeight < scrollHeight - 6);
  }, []);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      const cached = getCachedUserWorkspaceSummary();
      if (cached && active) {
        setUserSummary(cached);
        setIsProfileLoading(false);
      }
      const summary = await getCurrentUserWorkspaceSummary();
      if (active) {
        setUserSummary(summary);
        setIsProfileLoading(false);
      }
    };
    void loadProfile();

    const supabase = getSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadProfile();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  const closeSidebar = () => setSidebarOpen(false);

  // Lock background page scroll whenever the mobile slide-over sidebar is open
  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncScrollLock = () => {
      const isMobile = window.innerWidth <= 960;
      if (sidebarOpen && isMobile) {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
      } else {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        if (!isMobile && sidebarOpen) {
          setSidebarOpen(false);
        }
      }
    };

    syncScrollLock();
    window.addEventListener("resize", syncScrollLock);
    return () => {
      window.removeEventListener("resize", syncScrollLock);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, [sidebarOpen, setSidebarOpen]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const raf = requestAnimationFrame(updateScrollIndicators);
    const ro = new ResizeObserver(updateScrollIndicators);
    ro.observe(nav);
    window.addEventListener("resize", updateScrollIndicators);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", updateScrollIndicators);
    };
  }, [updateScrollIndicators, sidebarCollapsed, sidebarOpen]);

  const effectiveBusinessType = businessType ?? userSummary?.businessType ?? null;
  const showStockMenu =
    effectiveBusinessType === "goods" ||
    (!authLoading && effectiveBusinessType !== "service");

  const resolvedName =
    profile?.full_name ||
    userSummary?.fullName ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split("@")[0] ||
    null;

  const resolvedBusiness =
    business?.name ||
    userSummary?.businessName ||
    (resolvedName ? "Pemilik Usaha" : null);

  const initials =
    (resolvedName
      ? resolvedName
          .replace(/\(.*?\)/g, "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? "")
          .join("")
      : "") ||
    userSummary?.initials ||
    "";

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("nova_user_summary");
      }
      setUserSummary(null);
      setConfirmSignOutOpen(false);
      setSidebarOpen(false);
      await signOut();
    } catch (err) {
      console.error("Gagal sign out:", err);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <div
        className={`sidebar-scrim${sidebarOpen ? " is-open" : ""}`}
        id="sidebar-scrim"
        onClick={closeSidebar}
      />

      <aside
        className={`sidebar${sidebarOpen ? " is-open" : ""}${sidebarCollapsed ? " is-collapsed" : ""}`}
        id="sidebar"
        aria-label="Workspace navigation"
      >
        <div className="sidebar-brand-row">
          <Link href="/" className="brand" aria-label="Nova home" title="Nova">
            <svg
              className="brand-mark"
              viewBox="0 0 38 26"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z"
                fill="currentColor"
              />
              <path
                d="M11.6 24.4L21.9 1.9C22.4 0.9 23.8 0.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z"
                fill="currentColor"
              />
            </svg>
            <span className="brand-name">Nova</span>
          </Link>
          <span className="brand-env">Admin</span>
        </div>

        <div
          className={`sidebar-nav-shell${canScrollUp ? " can-scroll-up" : ""}${canScrollDown ? " can-scroll-down" : ""}`}
        >
          <nav
            ref={navRef}
            className="sidebar-nav"
            aria-label="Menu utama"
            onScroll={updateScrollIndicators}
          >
          <div>
            <p className="nav-group-label">Utama</p>
            <ul className="nav-list">
              <li>
                <Link
                  href={SECTION_META.beranda.href}
                  className="nav-btn"
                  title="Beranda"
                  aria-current={
                    activeSection.slug === "beranda" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M3 9.2L10 3.5L17 9.2V16.2C17 16.9 16.4 17.5 15.7 17.5H4.3C3.6 17.5 3 16.9 3 16.2V9.2Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M7.8 17.5V11.8H12.2V17.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Beranda</span>
                </Link>
              </li>

              <li>
                <Link
                  href={SECTION_META.keuangan.href}
                  className="nav-btn"
                  title="Keuangan"
                  aria-current={
                    activeSection.slug === "keuangan" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect
                      x="2.5"
                      y="4.5"
                      width="15"
                      height="11"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M2.5 8.2H17.5M13.5 12.2H15"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Keuangan</span>
                </Link>
              </li>

              <li>
                <Link
                  href={SECTION_META["command-center"].href}
                  className="nav-btn"
                  title="Command Center"
                  aria-current={
                    activeSection.slug === "command-center" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect
                      x="2.5"
                      y="3.5"
                      width="15"
                      height="13"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M6.2 8.2L8.6 10.2L6.2 12.2M10.5 12.2H13.8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Command Center</span>
                </Link>
              </li>

              <li>
                <Link
                  href={SECTION_META["daftar-tugas"].href}
                  className="nav-btn"
                  title="Daftar Tugas"
                  aria-current={
                    activeSection.slug === "daftar-tugas" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M3.5 6L5 7.5L7.5 4.8M10 6H16.5M3.5 10.8L5 12.3L7.5 9.6M10 10.8H16.5M3.5 15.5H7.5M10 15.5H16.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Daftar Tugas</span>
                  <span className="nav-count" id="nav-task-count">
                    {pendingTaskCount}
                  </span>
                </Link>
              </li>

              {showStockMenu && (
                <li>
                  <Link
                    href={SECTION_META.stok.href}
                    className="nav-btn"
                    title="Stok"
                    aria-current={
                      activeSection.slug === "stok" ? "page" : undefined
                    }
                    onClick={closeSidebar}
                  >
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M10 3L16.5 6.75V13.25L10 17L3.5 13.25V6.75L10 3Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M10 10V17M10 10L16.5 6.75M10 10L3.5 6.75"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                    </svg>
                    <span>Stok</span>
                    <span className="nav-count" id="nav-project-count">
                      {stockCount}
                    </span>
                  </Link>
                </li>
              )}

              <li>
                <Link
                  href={SECTION_META.arsip.href}
                  className="nav-btn"
                  title="Arsip"
                  aria-current={
                    activeSection.slug === "arsip" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect
                      x="2.5"
                      y="3.5"
                      width="15"
                      height="3.5"
                      rx="1"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M4 7V15C4 15.8 4.7 16.5 5.5 16.5H14.5C15.3 16.5 16 15.8 16 15V7M8.2 10.5H11.8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Arsip</span>
                </Link>
              </li>

              <li>
                <Link
                  href={SECTION_META["katalog-agent"].href}
                  className="nav-btn"
                  title="Katalog Agent"
                  aria-current={
                    activeSection.slug === "katalog-agent" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <rect
                      x="3.5"
                      y="5"
                      width="13"
                      height="10.5"
                      rx="2.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M10 2.5V5M7.5 10H7.6M12.5 10H12.6M7.5 12.8H12.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Katalog Agent</span>
                  <span className="nav-count">{activeAgentCount}</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="nav-group-label">Akun</p>
            <ul className="nav-list">
              <li>
                <Link
                  href={SECTION_META.profile.href}
                  className="nav-btn"
                  title="Profile"
                  aria-current={
                    activeSection.slug === "profile" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle
                      cx="10"
                      cy="7"
                      r="3"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M4 16.2C4.7 13.4 7 12 10 12C13 12 15.3 13.4 16 16.2"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Profile</span>
                </Link>
              </li>

              <li>
                <Link
                  href={SECTION_META.settings.href}
                  className="nav-btn"
                  title="Settings"
                  aria-current={
                    activeSection.slug === "settings" ? "page" : undefined
                  }
                  onClick={closeSidebar}
                >
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle
                      cx="10"
                      cy="10"
                      r="2.5"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M10 3.2V5M10 15V16.8M3.2 10H5M15 10H16.8M5.2 5.2L6.5 6.5M13.5 13.5L14.8 14.8M14.8 5.2L13.5 6.5M6.5 13.5L5.2 14.8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Settings</span>
                </Link>
              </li>
            </ul>
          </div>
        </nav>

          {canScrollDown && (
            <button
              type="button"
              className="sidebar-scroll-hint"
              aria-label="Scroll menu ke bawah"
              title="Scroll ke bawah untuk menu lainnya"
              onClick={() => {
                navRef.current?.scrollBy({ top: 140, behavior: "smooth" });
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {!sidebarCollapsed && <span>Scroll</span>}
            </button>
          )}
        </div>

        <div className="sidebar-footer">
          {resolvedName ? (
            <div
              className="profile-chip"
              title={`${resolvedName}${resolvedBusiness ? ` · ${resolvedBusiness}` : ""}`}
            >
              <div className="avatar" aria-hidden="true">
                {initials}
              </div>
              <div className="profile-meta">
                <p className="profile-name">{resolvedName}</p>
                <p className="profile-role">{resolvedBusiness}</p>
              </div>
            </div>
          ) : authLoading || isProfileLoading ? (
            <div
              className="profile-chip"
              aria-busy="true"
              aria-label="Memuat profil"
            >
              <div className="avatar" aria-hidden="true" />
              <div
                className="profile-meta"
                style={{
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div className="profile-skeleton-line" style={{ width: "72%" }} />
                <div
                  className="profile-skeleton-line"
                  style={{ width: "54%", height: 9 }}
                />
              </div>
            </div>
          ) : null}
          <Link href="/" className="back-link" title="Back to Landing Page">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 12.5L5.5 8L10 3.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Back to Landing Page</span>
          </Link>
          {resolvedName && (
            <button
              type="button"
              className="back-link signout-link"
              title="Keluar dari akun"
              onClick={() => setConfirmSignOutOpen(true)}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M6 14H3.33A1.33 1.33 0 0 1 2 12.67V3.33A1.33 1.33 0 0 1 3.33 2H6M10.67 11.33L14 8l-3.33-3.33M14 8H6"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>

      <SignOutConfirmDialog
        open={confirmSignOutOpen}
        isLoading={isSigningOut}
        onConfirm={() => void handleConfirmSignOut()}
        onCancel={() => setConfirmSignOutOpen(false)}
      />
    </>
  );
}
