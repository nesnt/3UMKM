"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  completePasswordRecovery,
  sendPasswordResetEmail,
  signInWithDemoAccount,
  signInWithEmail,
  type AuthActionResult,
} from "@/lib/supabase/auth-service";
import {
  AuthInlineAlert,
  type AuthInlineFeedback,
} from "./AuthInlineAlert";

interface LoginFormProps {
  recoveryMode?: boolean;
  onSuccess: (result: AuthActionResult) => void;
  onRecoveryComplete?: (result: AuthActionResult) => void;
  onCancelRecovery?: () => void;
  onSwitchToRegister: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBER_EMAIL_KEY = "nova_remembered_email";

function EyeToggleIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

export function LoginForm({
  recoveryMode = false,
  onSuccess,
  onRecoveryComplete,
  onCancelRecovery,
  onSwitchToRegister,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [feedback, setFeedback] = useState<AuthInlineFeedback | null>(null);

  // Recovery state
  const [recoveryPass, setRecoveryPass] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [showRecoveryPass, setShowRecoveryPass] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (saved) {
        Promise.resolve(saved).then((val) => {
          setEmail((prev) => prev || val);
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFeedback({
        message: "Isi email dan kata sandi terlebih dahulu.",
        tone: "error",
      });
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setFeedback({ message: "Format email belum benar.", tone: "error" });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      if (typeof window !== "undefined") {
        try {
          if (rememberMe) {
            window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
          } else {
            window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
          }
        } catch {
          // Ignore storage quota errors
        }
      }
      const result = await signInWithEmail(trimmedEmail, password);
      setFeedback({
        message: `Selamat datang kembali, ${result.fullName}. Mengarahkan...`,
        tone: "success",
      });
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal masuk. Periksa email dan kata sandi.";
      setFeedback({ message: msg, tone: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (isSubmitting || isSendingReset) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setFeedback({
        message:
          "Masukkan email yang valid terlebih dahulu untuk reset kata sandi.",
        tone: "error",
      });
      return;
    }
    setIsSendingReset(true);
    try {
      setFeedback({ message: "Mengirim tautan reset...", tone: "info" });
      await sendPasswordResetEmail(trimmedEmail);
      setFeedback({
        message: "Tautan atur ulang kata sandi dikirim ke emailmu.",
        tone: "success",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mengirim tautan reset.";
      setFeedback({ message: msg, tone: "error" });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleDemoLogin = async () => {
    setIsSubmitting(true);
    setFeedback({ message: "Masuk ke akun demo UMKM...", tone: "info" });
    try {
      const result = await signInWithDemoAccount();
      setFeedback({
        message: `Berhasil masuk sebagai ${result.fullName}. Membuka dashboard...`,
        tone: "success",
      });
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal masuk ke akun demo.";
      setFeedback({ message: msg, tone: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecoverySubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (recoveryPass.length < 6) {
      setFeedback({
        message: "Kata sandi baru minimal 6 karakter.",
        tone: "error",
      });
      return;
    }
    if (recoveryPass !== recoveryConfirm) {
      setFeedback({
        message: "Konfirmasi kata sandi tidak cocok.",
        tone: "error",
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const result = await completePasswordRecovery(recoveryPass);
      setRecoveryPass("");
      setRecoveryConfirm("");
      setFeedback({
        message: "Kata sandi berhasil diperbarui. Mengarahkan...",
        tone: "success",
      });
      if (onRecoveryComplete) {
        onRecoveryComplete(result);
      } else {
        onSuccess(result);
      }
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : "Gagal mengatur ulang kata sandi.",
        tone: "error",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (recoveryMode) {
    return (
      <form className="auth-form" onSubmit={handleRecoverySubmit} noValidate>
        <h1>Atur ulang kata sandi</h1>
        <p className="form-sub">
          Masukkan kata sandi baru untuk mengamankan kembali akunmu.
        </p>

        <AuthInlineAlert feedback={feedback} />

        <div className="input-group has-toggle">
          <input
            type={showRecoveryPass ? "text" : "password"}
            name="new_password"
            aria-label="Kata sandi baru"
            placeholder="Kata sandi baru (min. 6 karakter)"
            autoComplete="new-password"
            minLength={6}
            value={recoveryPass}
            onChange={(e) => {
              setFeedback(null);
              setRecoveryPass(e.target.value);
            }}
            required
          />
          <button
            type="button"
            className={`toggle-password${showRecoveryPass ? " on" : ""}`}
            aria-label={
              showRecoveryPass ? "Sembunyikan kata sandi" : "Lihat kata sandi"
            }
            aria-pressed={showRecoveryPass}
            onClick={() => setShowRecoveryPass((prev) => !prev)}
          >
            <EyeToggleIcon visible={showRecoveryPass} />
          </button>
        </div>

        <div className="input-group">
          <input
            type={showRecoveryPass ? "text" : "password"}
            name="confirm_password"
            aria-label="Ulangi kata sandi baru"
            placeholder="Ulangi kata sandi baru"
            autoComplete="new-password"
            minLength={6}
            value={recoveryConfirm}
            onChange={(e) => {
              setFeedback(null);
              setRecoveryConfirm(e.target.value);
            }}
            required
          />
        </div>

        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          <span>{isSubmitting ? "Menyimpan..." : "Simpan Kata Sandi"}</span>
        </button>

        {onCancelRecovery && (
          <p className="mobile-switch" style={{ display: "block", marginTop: 16 }}>
            <button type="button" onClick={onCancelRecovery}>
              Kembali ke Masuk
            </button>
          </p>
        )}
      </form>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Masuk ke Nova</h1>
      <p className="form-sub">
        Lanjutkan pengelolaan usahamu bersama tim agen AI.
      </p>

      <AuthInlineAlert feedback={feedback} />

      <div className="input-group">
        <input
          type="email"
          name="email"
          aria-label="Email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setFeedback(null);
            setEmail(e.target.value);
          }}
          required
        />
      </div>

      <div className="input-group has-toggle">
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          aria-label="Kata sandi"
          placeholder="Kata sandi"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setFeedback(null);
            setPassword(e.target.value);
          }}
          required
        />
        <button
          type="button"
          className={`toggle-password${showPassword ? " on" : ""}`}
          aria-label={
            showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
          }
          aria-pressed={showPassword}
          onClick={() => setShowPassword((prev) => !prev)}
        >
          <EyeToggleIcon visible={showPassword} />
        </button>
      </div>

      <div className="form-options">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          Ingat email saya
        </label>
        <button
          type="button"
          className="forgot-link"
          disabled={isSubmitting || isSendingReset}
          onClick={() => void handleForgotPassword()}
        >
          {isSendingReset ? "Mengirim..." : "Lupa kata sandi?"}
        </button>
      </div>

      <button type="submit" className="btn-primary" disabled={isSubmitting}>
        <span>{isSubmitting ? "Memproses..." : "Masuk"}</span>
        <svg className="arrow" viewBox="0 0 20 20" fill="none">
          <path
            d="M3.75 10H16.25M16.25 10L11.25 5M16.25 10L11.25 15"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <span className="divider-text">atau akses cepat</span>
      <div className="social-container">
        <button
          type="button"
          className="social-btn"
          onClick={() => void handleDemoLogin()}
          disabled={isSubmitting}
        >
          Coba Akun Demo
        </button>
      </div>

      <p className="mobile-switch">
        Belum punya akun?
        <button type="button" onClick={onSwitchToRegister}>
          Daftar
        </button>
      </p>
    </form>
  );
}
