"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthActionResult } from "@/lib/supabase/auth-service";
import { AuthOfficeScene } from "./AuthOfficeScene";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { SetupWizard } from "./SetupWizard";
import "./auth.css";

export type AuthPortalMode = "login" | "register" | "setup";

interface AuthPortalProps {
  initialMode?: AuthPortalMode;
}

export function AuthPortal({ initialMode = "login" }: AuthPortalProps) {
  const router = useRouter();
  const registerContainerRef = useRef<HTMLDivElement | null>(null);

  const [rightPanelActive, setRightPanelActive] = useState(
    initialMode === "register" || initialMode === "setup"
  );
  const [setupActive, setSetupActive] = useState(initialMode === "setup");
  const [showSetupWizard, setShowSetupWizard] = useState(
    initialMode === "setup"
  );
  const [pause3DScene, setPause3DScene] = useState(initialMode === "setup");

  const [toast, setToast] = useState<{
    message: string;
    isError: boolean;
    visible: boolean;
  }>({ message: "", isError: false, visible: false });
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError, visible: true });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const expandIntoSetup = useCallback(() => {
    setRightPanelActive(true);
    setSetupActive(true);
    setTimeout(() => {
      setShowSetupWizard(true);
    }, 280);
    setTimeout(() => {
      setPause3DScene(true);
    }, 760);
  }, []);

  const handleLoginSuccess = useCallback(
    (result: AuthActionResult) => {
      if (result.hasCompletedSetup) {
        router.push("/dashboard");
      } else {
        expandIntoSetup();
      }
    },
    [expandIntoSetup, router]
  );

  const handleRegisterSuccess = useCallback(() => {
    expandIntoSetup();
  }, [expandIntoSetup]);

  const handleSetupComplete = useCallback(() => {
    router.push("/dashboard");
  }, [router]);

  const rootClassName = [
    "nova-auth-root",
    rightPanelActive ? "right-panel-active" : "",
    setupActive ? "setup-active" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClassName}>
      {/* Panel Kanan: Daftar -> Melebar menjadi Setup Usaha */}
      <div
        ref={registerContainerRef}
        className="form-container register-container"
      >
        {!showSetupWizard && (
          <RegisterForm
            onSuccess={handleRegisterSuccess}
            onSwitchToLogin={() => setRightPanelActive(false)}
            onNotify={showToast}
          />
        )}

        <SetupWizard
          isVisible={showSetupWizard}
          onCompleteToDashboard={handleSetupComplete}
          onNotify={showToast}
          scrollContainerRef={registerContainerRef}
        />
      </div>

      {/* Panel Kiri: Masuk */}
      <div className="form-container login-container">
        <LoginForm
          onSuccess={handleLoginSuccess}
          onSwitchToRegister={() => setRightPanelActive(true)}
          onNotify={showToast}
        />
      </div>

      {/* Overlay + 3D Kantor */}
      <div className="overlay-container">
        <div className="overlay">
          <AuthOfficeScene paused={pause3DScene} />
          <div className="overlay-scrim" />

          <div className="overlay-panel overlay-left">
            <span className="overlay-badge">
              <svg viewBox="0 0 38 26" fill="currentColor">
                <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
                <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
              </svg>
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
              onClick={() => setRightPanelActive(false)}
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
              <svg viewBox="0 0 38 26" fill="currentColor">
                <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
                <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
              </svg>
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
              onClick={() => setRightPanelActive(true)}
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

      <div
        className={`toast${toast.visible ? " show" : ""}${toast.isError ? " is-error" : ""}`}
        role="status"
        aria-live="polite"
      >
        <span className="toast-dot" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
