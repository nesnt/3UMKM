"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import type { AuthActionResult } from "@/lib/supabase/auth-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AuthOfficeScene } from "./AuthOfficeScene";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { SetupWizard } from "./SetupWizard";
import "./auth.css";

export type AuthPortalMode = "login" | "register" | "setup";

interface AuthPortalProps {
  initialMode?: AuthPortalMode;
}

function NovaLogoIcon() {
  return (
    <svg viewBox="0 0 38 26" fill="currentColor" aria-hidden="true">
      <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
      <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
    </svg>
  );
}

export function AuthPortal({ initialMode = "login" }: AuthPortalProps) {
  const router = useRouter();
  const setupStageRef = useRef<HTMLDivElement | null>(null);
  const formsTrackRef = useRef<HTMLDivElement | null>(null);
  const loginBoxRef = useRef<HTMLDivElement | null>(null);
  const registerBoxRef = useRef<HTMLDivElement | null>(null);
  const trackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const [rightPanelActive, setRightPanelActive] = useState(
    initialMode === "register" || initialMode === "setup"
  );
  const [setupActive, setSetupActive] = useState(initialMode === "setup");
  const [setupReady, setSetupReady] = useState(initialMode === "setup");
  const [showSetupWizard, setShowSetupWizard] = useState(
    initialMode === "setup"
  );
  const [pause3DScene, setPause3DScene] = useState(initialMode === "setup");
  const [hasSkipBar, setHasSkipBar] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const [toast, setToast] = useState<{
    message: string;
    isError: boolean;
    visible: boolean;
  }>({ message: "", isError: false, visible: false });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setupTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError, visible: true });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3200);
  }, []);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  const handleSetupStepChange = useCallback(
    (step: number) => {
      setHasSkipBar(step === 5);
      clearToast();
    },
    [clearToast]
  );

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("recovery") === "1") {
        Promise.resolve(true).then((v) => {
          setRecoveryMode(v);
          setRightPanelActive(false);
          setSetupActive(false);
          setSetupReady(false);
          setShowSetupWizard(false);
          setPause3DScene(false);
        });
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setRightPanelActive(false);
        setSetupActive(false);
        setSetupReady(false);
        setShowSetupWizard(false);
        setPause3DScene(false);
      }
    });

    const onPopState = () => {
      if (typeof window === "undefined") return;
      const path = window.location.pathname;
      if (path === "/auth" || path === "/login" || path === "/register") {
        setupTimersRef.current.forEach(clearTimeout);
        setupTimersRef.current = [];
        setSetupActive(false);
        setSetupReady(false);
        setShowSetupWizard(false);
        setPause3DScene(false);
        setRightPanelActive(path === "/register");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("popstate", onPopState);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (trackTimerRef.current) clearTimeout(trackTimerRef.current);
      setupTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  const switchAuthMode = useCallback(
    (toRegister: boolean) => {
      if (typeof window !== "undefined" && !setupActive) {
        const targetUrl = `${toRegister ? "/register" : "/login"}${
          window.location.search
        }`;
        if (
          window.location.pathname + window.location.search !== targetUrl
        ) {
          window.history.replaceState(window.history.state, "", targetUrl);
        }
      }

      if (toRegister === rightPanelActive) return;

      const track = formsTrackRef.current;
      const fromEl = toRegister ? loginBoxRef.current : registerBoxRef.current;
      const toEl = toRegister ? registerBoxRef.current : loginBoxRef.current;

      if (
        typeof window !== "undefined" &&
        window.innerWidth <= 820 &&
        track &&
        fromEl &&
        toEl
      ) {
        const fromH = track.offsetHeight || fromEl.offsetHeight;
        const toH = toEl.offsetHeight;
        if (fromH > 0 && toH > 0) {
          track.style.height = `${fromH}px`;
          void track.offsetHeight;
          requestAnimationFrame(() => {
            track.style.height = `${toH}px`;
          });
          if (trackTimerRef.current) clearTimeout(trackTimerRef.current);
          trackTimerRef.current = setTimeout(() => {
            if (formsTrackRef.current) {
              formsTrackRef.current.style.height = "";
            }
          }, 440);
        }
      }

      setRightPanelActive(toRegister);
    },
    [rightPanelActive, setupActive]
  );

  const expandIntoSetup = useCallback(() => {
    setupTimersRef.current.forEach(clearTimeout);
    setupTimersRef.current = [];
    setSetupActive(true);
    if (typeof window !== "undefined") {
      if (window.location.pathname !== "/setup") {
        window.history.pushState({ novaPortal: "setup" }, "", "/setup");
      }
    }
    const t1 = setTimeout(() => {
      setShowSetupWizard(true);
    }, 280);
    const t2 = setTimeout(() => {
      setPause3DScene(true);
      setSetupReady(true);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      }
    }, 680);
    setupTimersRef.current.push(t1, t2);
  }, []);

  const resolveSafeNextPath = useCallback((): string => {
    if (typeof window === "undefined") return "/dashboard";
    const nextParam = new URLSearchParams(window.location.search).get("next");
    if (
      nextParam &&
      (nextParam === "/dashboard" ||
        nextParam.startsWith("/dashboard/") ||
        nextParam.startsWith("/dashboard?"))
    ) {
      return nextParam;
    }
    return "/dashboard";
  }, []);

  const handleLoginSuccess = useCallback(
    (result: AuthActionResult) => {
      if (result.hasCompletedSetup) {
        router.push(resolveSafeNextPath());
      } else {
        expandIntoSetup();
      }
    },
    [expandIntoSetup, resolveSafeNextPath, router]
  );

  const handleRegisterSuccess = useCallback(
    (result: AuthActionResult) => {
      if (result.needsEmailConfirmation) return;
      expandIntoSetup();
    },
    [expandIntoSetup]
  );

  const handleRecoveryComplete = useCallback(
    (result: AuthActionResult) => {
      setRecoveryMode(false);
      if (result.hasCompletedSetup) {
        router.replace(resolveSafeNextPath());
      } else {
        expandIntoSetup();
      }
    },
    [expandIntoSetup, resolveSafeNextPath, router]
  );

  const handleSetupComplete = useCallback(() => {
    router.push("/dashboard");
  }, [router]);

  const handleSheetTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (setupActive || window.innerWidth > 820 || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      active: true,
    };
  };

  const handleSheetTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start.active || setupActive || window.innerWidth > 820) return;
    swipeStartRef.current.active = false;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      if (dx < 0) switchAuthMode(true);
      else switchAuthMode(false);
    }
  };

  const rootClassName = [
    "nova-auth-root",
    rightPanelActive ? "right-panel-active" : "",
    setupActive ? "setup-active" : "",
    setupReady ? "setup-ready" : "",
    hasSkipBar ? "setup-has-skip" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClassName}>
      {/* Overlay + 3D Kantor (Panoramic Header di Mobile, Split Panel di Desktop) */}
      {!setupReady && (
        <div className="overlay-container">
          <div className="overlay">
            <AuthOfficeScene
              paused={pause3DScene}
              isRegisterActive={rightPanelActive}
            />
            <div className="overlay-scrim" />

            <div className="mobile-hero-hud">
              <span className="overlay-badge">
                <NovaLogoIcon />
                Nova
              </span>
              <span className="mobile-live-pill">
                <span className="mobile-live-dot" />
                Kantor AI Aktif
              </span>
            </div>

            <div className="overlay-panel overlay-left">
              <span className="overlay-badge">
                <NovaLogoIcon />
                Nova
              </span>
              <h2>Selamat datang kembali</h2>
              <p>
                Sudah punya akun? Masuk untuk memantau laporan, keuangan, dan
                tugas tim agenmu.
              </p>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => switchAuthMode(false)}
              >
                <svg className="arrow go-left" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M16.25 10H3.75M3.75 10L8.75 5M3.75 10L8.75 15"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Masuk
              </button>
            </div>

            <div className="overlay-panel overlay-right">
              <span className="overlay-badge">
                <NovaLogoIcon />
                Nova
              </span>
              <h2>Kelola usaha lebih ringan</h2>
              <p>
                Belum punya akun? Daftar sekarang dan aktifkan tim agen AI untuk
                usahamu.
              </p>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => switchAuthMode(true)}
              >
                Daftar
                <svg className="arrow go-right" viewBox="0 0 20 20" fill="none">
                  <path
                    d="M3.75 10H16.25M16.25 10L11.25 5M16.25 10L11.25 15"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shell Form Masuk & Daftar (Floating Bottom Sheet di Mobile, Split Panel di Desktop) */}
      {!setupReady && (
        <div
          className="forms-shell"
          onTouchStart={handleSheetTouchStart}
          onTouchEnd={handleSheetTouchEnd}
        >
          <div className="mobile-sheet-head">
            <div className="sheet-grabber" aria-hidden="true" />
            <div
              className="mobile-tabs"
              role="tablist"
              aria-label="Pilih mode autentikasi"
            >
              <div className="mobile-tab-thumb" aria-hidden="true" />
              <button
                type="button"
                className={`mobile-tab-btn${!rightPanelActive ? " is-active" : ""}`}
                role="tab"
                aria-selected={!rightPanelActive}
                onClick={() => switchAuthMode(false)}
              >
                Masuk
              </button>
              <button
                type="button"
                className={`mobile-tab-btn${rightPanelActive ? " is-active" : ""}`}
                role="tab"
                aria-selected={rightPanelActive}
                onClick={() => switchAuthMode(true)}
              >
                Daftar
              </button>
            </div>
          </div>

          <div ref={formsTrackRef} className="forms-track">
            <div
              ref={registerBoxRef}
              className="form-container register-container"
              aria-hidden={!rightPanelActive}
              inert={!rightPanelActive}
            >
              <RegisterForm
                isActive={rightPanelActive}
                onSuccess={handleRegisterSuccess}
                onSwitchToLogin={() => switchAuthMode(false)}
              />
            </div>

            <div
              ref={loginBoxRef}
              className="form-container login-container"
              aria-hidden={rightPanelActive}
              inert={rightPanelActive}
            >
              <LoginForm
                isActive={!rightPanelActive}
                recoveryMode={recoveryMode}
                onSuccess={handleLoginSuccess}
                onRecoveryComplete={handleRecoveryComplete}
                onCancelRecovery={() => {
                  setRecoveryMode(false);
                  if (typeof window !== "undefined") {
                    const authPath =
                      window.location.pathname === "/register"
                        ? "/register"
                        : "/login";
                    window.history.replaceState({}, "", authPath);
                  }
                }}
                onSwitchToRegister={() => switchAuthMode(true)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tirai Transisi menuju Setup Usaha */}
      <div className="setup-curtain" aria-hidden="true" />

      {/* Panggung Penuh Setup Usaha */}
      {showSetupWizard && (
        <div ref={setupStageRef} className="setup-stage">
          <SetupWizard
            isVisible={showSetupWizard}
            onCompleteToDashboard={handleSetupComplete}
            onNotify={showToast}
            scrollContainerRef={setupStageRef}
            onStepChange={handleSetupStepChange}
          />
        </div>
      )}

      {setupActive && (
        <div
          className={`toast${toast.visible ? " show" : ""}${toast.isError ? " is-error" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="toast-dot" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
