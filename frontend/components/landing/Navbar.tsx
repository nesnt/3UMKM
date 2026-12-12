"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SignOutConfirmDialog } from "@/components/auth/SignOutConfirmDialog";
import {
  getCachedUserWorkspaceSummary,
  getCurrentUserWorkspaceSummary,
  signOutUser,
  type UserWorkspaceSummary,
} from "@/lib/supabase/auth-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type NavSectionKey =
  | "beranda"
  | "fitur"
  | "tim-agent"
  | "workspace"
  | "cara-kerja"
  | "testimoni"
  | "faq";

const NAV_ITEMS: {
  key: NavSectionKey;
  label: string;
  desc: string;
  href: string;
}[] = [
  {
    key: "beranda",
    label: "Beranda",
    desc: "Kantor 3D untuk UMKM",
    href: "#beranda",
  },
  {
    key: "fitur",
    label: "Fitur",
    desc: "Keuangan, stok, dan tugas",
    href: "#fitur",
  },
  {
    key: "tim-agent",
    label: "Tim Agent",
    desc: "Pegawai AI yang siap kamu beri tugas",
    href: "#tim-agent",
  },
  {
    key: "workspace",
    label: "Ruang Kerja",
    desc: "Jelajahi modul kerja satu per satu",
    href: "#workspace",
  },
  {
    key: "cara-kerja",
    label: "Cara Kerja",
    desc: "Dari daftar sampai kantor jalan",
    href: "#cara-kerja",
  },
  {
    key: "testimoni",
    label: "Testimoni",
    desc: "Cerita dari pemilik usaha",
    href: "#testimoni",
  },
  {
    key: "faq",
    label: "FAQ",
    desc: "Jawaban sebelum kamu bertanya",
    href: "#faq",
  },
];

export function Navbar() {
  const [activeNav, setActiveNav] = useState<NavSectionKey>("beranda");
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [userSummary, setUserSummary] = useState<UserWorkspaceSummary | null>(
    null
  );

  const profileWrapRef = useRef<HTMLDivElement | null>(null);
  const navListRef = useRef<HTMLUListElement | null>(null);
  const navLinkRefs = useRef<Partial<Record<NavSectionKey, HTMLAnchorElement | null>>>({});
  const clickLockUntilRef = useRef<number>(0);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  useEffect(() => {
    let active = true;
    const cached = getCachedUserWorkspaceSummary();
    if (cached) {
      queueMicrotask(() => {
        if (active) setUserSummary(cached);
      });
    }

    const loadUser = async () => {
      const summary = await getCurrentUserWorkspaceSummary();
      if (active) setUserSummary(summary);
    };
    void loadUser();

    const supabase = getSupabaseBrowserClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadUser();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const SPY_SECTIONS: NavSectionKey[] = [
      "fitur",
      "tim-agent",
      "workspace",
      "cara-kerja",
      "testimoni",
      "faq",
    ];
    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      setIsScrolled(scrollY > 24);

      if (Date.now() < clickLockUntilRef.current) return;

      const nearBottom =
        window.innerHeight + scrollY >=
        document.documentElement.scrollHeight - 60;
      if (nearBottom) {
        setActiveNav("faq");
        return;
      }

      const probe = scrollY + 180;
      let current: NavSectionKey = "beranda";
      for (const id of SPY_SECTIONS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + scrollY;
        if (probe >= top) {
          current = id;
        }
      }
      setActiveNav(current);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(updateOnScroll);
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const syncIndicator = () => {
      const listEl = navListRef.current;
      const activeEl = navLinkRefs.current[activeNav];
      if (!listEl || !activeEl) return;
      const listRect = listEl.getBoundingClientRect();
      const linkRect = activeEl.getBoundingClientRect();
      if (linkRect.width <= 0) return;
      setIndicator({
        left: linkRect.left - listRect.left,
        width: linkRect.width,
        visible: true,
      });
    };

    const rafId = requestAnimationFrame(syncIndicator);
    window.addEventListener("resize", syncIndicator, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncIndicator);
    };
  }, [activeNav]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        profileWrapRef.current &&
        !profileWrapRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [profileMenuOpen]);

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutUser();
      setUserSummary(null);
      setConfirmSignOutOpen(false);
      setProfileMenuOpen(false);
      setMobileOpen(false);
    } catch (err) {
      console.error("Gagal keluar akun:", err);
    } finally {
      setIsSigningOut(false);
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 760) setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [mobileOpen]);

  return (
    <>
      <header
        className={`nl-navbar${isScrolled ? " is-scrolled" : ""}${mobileOpen ? " is-menu-open" : ""}`}
      >
        <div className="nl-container nl-navbar-inner">
          <a href="#beranda" className="nl-brand" aria-label="Nova Beranda">
            <svg
              className="nl-brand-icon"
              viewBox="0 0 38 26"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
              <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
            </svg>
            <span>Nova</span>
          </a>

          <nav aria-label="Navigasi utama">
            <ul
              ref={navListRef}
              className={`nl-nav-links${mobileOpen ? " is-open" : ""}`}
              id="navLinks"
            >
              {NAV_ITEMS.map((item) => (
                <li key={item.key}>
                  <a
                    ref={(el) => {
                      navLinkRefs.current[item.key] = el;
                    }}
                    href={item.href}
                    className={`nl-nav-link${activeNav === item.key ? " is-active" : ""}`}
                    aria-current={activeNav === item.key ? "page" : undefined}
                    onClick={(e) => {
                      clickLockUntilRef.current = Date.now() + 650;
                      setActiveNav(item.key);
                      if (mobileOpen) {
                        e.preventDefault();
                        setMobileOpen(false);
                        requestAnimationFrame(() => {
                          requestAnimationFrame(() => {
                            if (item.key === "beranda") {
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            } else {
                              document
                                .getElementById(item.key)
                                ?.scrollIntoView({ behavior: "smooth" });
                            }
                          });
                        });
                      }
                    }}
                  >
                    <span className="nl-nav-link-body">
                      <span className="nl-nav-link-text">{item.label}</span>
                      <span className="nl-nav-link-desc">{item.desc}</span>
                    </span>
                  </a>
                </li>
              ))}
              <li className="nl-nav-mobile-only">
                <div className="nl-nav-mobile-actions">
                  {userSummary ? (
                    <>
                      <Link
                        href="/dashboard/profile"
                        className="nl-btn nl-btn-ghost-mobile nl-nav-mobile-link"
                        onClick={() => setMobileOpen(false)}
                      >
                        Profil
                      </Link>
                      <Link
                        href="/dashboard"
                        className="nl-btn nl-btn-primary nl-nav-mobile-link"
                        onClick={() => setMobileOpen(false)}
                      >
                        <span>Dashboard</span>
                        <svg
                          className="nl-arrow-right"
                          width="14"
                          height="14"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 10H16M16 10L11 5M16 10L11 15"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        className="nl-btn nl-btn-ghost-mobile nl-nav-mobile-link"
                        onClick={() => setMobileOpen(false)}
                      >
                        Masuk
                      </Link>
                      <Link
                        href="/register"
                        className="nl-btn nl-btn-primary nl-nav-mobile-link"
                        onClick={() => setMobileOpen(false)}
                      >
                        <span>Mulai Gratis</span>
                        <svg
                          className="nl-arrow-right"
                          width="14"
                          height="14"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M4 10H16M16 10L11 5M16 10L11 15"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </Link>
                    </>
                  )}
                </div>
              </li>
              <li
                className="nl-nav-indicator"
                aria-hidden="true"
                style={{
                  transform: `translate3d(${indicator.left}px, 0, 0)`,
                  width: `${indicator.width}px`,
                  opacity: indicator.visible ? 1 : 0,
                }}
              />
            </ul>
          </nav>

          <div className="nl-nav-actions">
            {userSummary ? (
              <div className="nl-profile-wrap" ref={profileWrapRef}>
                <button
                  type="button"
                  className="nl-profile-btn"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                >
                  <span className="nl-profile-avatar" aria-hidden="true">
                    {userSummary.initials}
                  </span>
                  <span className="nl-profile-name">{userSummary.fullName}</span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 6L8 10L12 6"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {profileMenuOpen && (
                  <div className="nl-profile-menu" role="menu">
                    <div className="nl-profile-header">
                      <div className="nl-profile-header-name">
                        {userSummary.fullName}
                      </div>
                      <div className="nl-profile-header-biz">
                        {userSummary.businessName}
                      </div>
                    </div>
                    <Link
                      href="/dashboard"
                      className="nl-profile-item"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                    >
                      Masuk ke Dashboard
                    </Link>
                    <Link
                      href="/dashboard/profile"
                      className="nl-profile-item"
                      role="menuitem"
                      onClick={() => setProfileMenuOpen(false)}
                    >
                      Profil
                    </Link>
                    <button
                      type="button"
                      className="nl-profile-item is-danger"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setConfirmSignOutOpen(true);
                      }}
                    >
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login" className="nl-nav-login-link">
                  Masuk
                </Link>
                <Link href="/register" className="nl-btn nl-btn-primary nl-btn-sm">
                  <span>Mulai Gratis</span>
                  <svg
                    className="nl-arrow-right"
                    width="14"
                    height="14"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 10H16M16 10L11 5M16 10L11 15"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              </>
            )}

            <button
              type="button"
              className="nl-nav-toggle"
              aria-controls="navLinks"
              aria-label={
                mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"
              }
              aria-expanded={mobileOpen}
              onClick={() => {
                setProfileMenuOpen(false);
                setMobileOpen((prev) => !prev);
              }}
            >
              <span className="nl-nav-toggle-label" aria-hidden="true">
                <span>Menu</span>
                <span>Tutup</span>
              </span>
              <span className="nl-nav-toggle-lines" aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </header>

      <SignOutConfirmDialog
        open={confirmSignOutOpen}
        isLoading={isSigningOut}
        onCancel={() => setConfirmSignOutOpen(false)}
        onConfirm={handleConfirmSignOut}
      />
    </>
  );
}
