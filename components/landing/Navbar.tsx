"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type NavSectionKey = "home" | "features" | "pricing" | "about";

const NAV_ITEMS: { key: NavSectionKey; label: string; href: string }[] = [
  { key: "home", label: "Home", href: "#home" },
  { key: "features", label: "Features", href: "#features" },
  { key: "pricing", label: "Pricing", href: "#pricing" },
  { key: "about", label: "About", href: "#about" },
];

export function Navbar() {
  const [activeNav, setActiveNav] = useState<NavSectionKey>("home");
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);

  const openMobileDrawer = () => {
    setMobileOpen(true);
    requestAnimationFrame(() => mobileCloseRef.current?.focus());
  };

  const closeMobileDrawer = (restoreFocus = false) => {
    setMobileOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => menuBtnRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeMobileDrawer(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <header className="site-header">
        <a href="#top" className="brand" aria-label="Nova home">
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
        </a>

        <nav className="primary-nav" aria-label="Primary navigation">
          <ul className="nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <a
                  className="nav-link"
                  href={item.href}
                  aria-current={activeNav === item.key ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveNav(item.key);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="header-actions">
          <Link href="/dashboard" className="btn btn-nav">
            Get Started
          </Link>

          <button
            ref={menuBtnRef}
            type="button"
            className="menu-toggle"
            id="mobile-menu-btn"
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-drawer"
            onClick={openMobileDrawer}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 6H17M3 10H17M3 14H17"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer (hidden on desktop) */}
      <div
        className={`mobile-drawer${mobileOpen ? " is-open" : ""}`}
        id="mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        hidden={!mobileOpen}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            closeMobileDrawer(true);
          }
        }}
      >
        <div className="mobile-drawer-panel">
          <div className="mobile-drawer-header">
            <span className="brand-name" style={{ fontSize: "1.35rem" }}>
              Nova
            </span>
            <button
              ref={mobileCloseRef}
              type="button"
              className="dialog-close"
              id="mobile-menu-close"
              aria-label="Close menu"
              onClick={() => closeMobileDrawer(true)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
          <ul className="mobile-nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <a
                  className="mobile-nav-link"
                  href={item.href}
                  aria-current={activeNav === item.key ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveNav(item.key);
                    closeMobileDrawer(false);
                  }}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <Link
            href="/dashboard"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={() => closeMobileDrawer(false)}
          >
            <span>Get Started</span>
            <svg
              className="icon-arrow"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3.75 10H16.25M16.25 10L11.25 5M16.25 10L11.25 15"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </div>
    </>
  );
}
