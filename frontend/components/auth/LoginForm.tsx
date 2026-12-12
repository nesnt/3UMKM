"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
  isActive?: boolean;
  recoveryMode?: boolean;
  onSuccess: (result: AuthActionResult) => void;
  onRecoveryComplete?: (result: AuthActionResult) => void;
  onCancelRecovery?: () => void;
  onSwitchToRegister: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REMEMBER_EMAIL_KEY = "nova_remembered_email";
const REMEMBER_EMAIL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/** Batas panjang isian, sama dengan batas yang dipakai server. */
const MAX_EMAIL = 254;
const MAX_PASSWORD = 72;

function readRememberedEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REMEMBER_EMAIL_KEY);
    if (!raw) return null;

    let savedEmail = "";
    let savedAt = 0;

    try {
      const parsed = JSON.parse(raw) as { email?: string; savedAt?: number };
      savedEmail = typeof parsed.email === "string" ? parsed.email : "";
      savedAt = typeof parsed.savedAt === "number" ? parsed.savedAt : 0;
    } catch {
      // Data lama (hanya email tanpa tanggal) dianggap kedaluwarsa.
      savedEmail = "";
      savedAt = 0;
    }

    if (!savedEmail || !savedAt || Date.now() - savedAt > REMEMBER_EMAIL_TTL_MS) {
      window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      return null;
    }

    return savedEmail;
  } catch {
    return null;
  }
}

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
  isActive = true,
  recoveryMode = false,
  onSuccess,
  onRecoveryComplete,
  onCancelRecovery,
  onSwitchToRegister,
}: LoginFormProps) {
  const Heading = isActive ? "h1" : "h2";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [feedback, setFeedback] = useState<AuthInlineFeedback | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  // Recovery state
  const [recoveryPass, setRecoveryPass] = useState("");
  const [recoveryConfirm, setRecoveryConfirm] = useState("");
  const [showRecoveryPass, setShowRecoveryPass] = useState(false);
  const [recoveryErrors, setRecoveryErrors] = useState<{
    pass?: string;
    confirm?: string;
  }>({});

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const recoveryPassRef = useRef<HTMLInputElement>(null);
  const recoveryConfirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = readRememberedEmail();
    if (!saved) return;
    Promise.resolve().then(() => {
      setEmail((prev) => prev || saved);
      setRememberMe(true);
    });
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const nextErrors: { email?: string; password?: string } = {};

    if (!trimmedEmail) {
      nextErrors.email = "Isi emailmu dulu.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = "Format email belum benar, contoh: nama@usaha.com.";
    }
    if (!password) {
      nextErrors.password = "Isi kata sandi dulu.";
    }

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      setFeedback(null);
      if (nextErrors.email) {
        emailRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setFeedback(null);
    try {
      if (typeof window !== "undefined") {
        try {
          if (rememberMe) {
            window.localStorage.setItem(
              REMEMBER_EMAIL_KEY,
              JSON.stringify({ email: trimmedEmail, savedAt: Date.now() })
            );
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
      setFieldErrors({ email: "Isi email yang valid untuk reset kata sandi." });
      setFeedback(null);
      emailRef.current?.focus();
      return;
    }
    setFieldErrors({});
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
    const nextErrors: { pass?: string; confirm?: string } = {};

    if (recoveryPass.length < 6) {
      nextErrors.pass = "Kata sandi baru minimal 6 karakter.";
    }
    if (!nextErrors.pass && recoveryPass !== recoveryConfirm) {
      nextErrors.confirm = "Ulangi kata sandi baru dengan isian yang sama.";
    }

    if (nextErrors.pass || nextErrors.confirm) {
      setRecoveryErrors(nextErrors);
      setFeedback(null);
      if (nextErrors.pass) {
        recoveryPassRef.current?.focus();
      } else {
        recoveryConfirmRef.current?.focus();
      }
      return;
    }

    setRecoveryErrors({});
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
        <Heading>Atur ulang kata sandi</Heading>
        <p className="form-sub">
          Masukkan kata sandi baru untuk mengamankan kembali akunmu.
        </p>

        <AuthInlineAlert feedback={feedback} />

        <div className="field">
          <label className="field-label" htmlFor="recovery-password">
            Kata sandi baru
          </label>
          <div className="input-group has-toggle">
            <input
              id="recovery-password"
              ref={recoveryPassRef}
              type={showRecoveryPass ? "text" : "password"}
              name="new_password"
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              minLength={6}
              maxLength={MAX_PASSWORD}
              aria-invalid={recoveryErrors.pass ? "true" : undefined}
              aria-describedby={
                recoveryErrors.pass ? "recovery-password-error" : undefined
              }
              value={recoveryPass}
              onChange={(e) => {
                setRecoveryErrors((prev) => ({ ...prev, pass: undefined }));
                setRecoveryPass(e.target.value);
              }}
              required
            />
            <button
              type="button"
              className={`toggle-password${showRecoveryPass ? " on" : ""}`}
              aria-label={
                showRecoveryPass
                  ? "Sembunyikan kata sandi"
                  : "Lihat kata sandi"
              }
              aria-pressed={showRecoveryPass}
              onClick={() => setShowRecoveryPass((prev) => !prev)}
            >
              <EyeToggleIcon visible={showRecoveryPass} />
            </button>
          </div>
          {recoveryErrors.pass && (
            <p className="field-error" id="recovery-password-error">
              {recoveryErrors.pass}
            </p>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="recovery-confirm">
            Ulangi kata sandi baru
          </label>
          <div className="input-group">
            <input
              id="recovery-confirm"
              ref={recoveryConfirmRef}
              type={showRecoveryPass ? "text" : "password"}
              name="confirm_password"
              placeholder="Ulangi kata sandi baru"
              autoComplete="new-password"
              minLength={6}
              maxLength={MAX_PASSWORD}
              aria-invalid={recoveryErrors.confirm ? "true" : undefined}
              aria-describedby={
                recoveryErrors.confirm ? "recovery-confirm-error" : undefined
              }
              value={recoveryConfirm}
              onChange={(e) => {
                setRecoveryErrors((prev) => ({ ...prev, confirm: undefined }));
                setRecoveryConfirm(e.target.value);
              }}
              required
            />
          </div>
          {recoveryErrors.confirm && (
            <p className="field-error" id="recovery-confirm-error">
              {recoveryErrors.confirm}
            </p>
          )}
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
      <Heading>Masuk ke Nova</Heading>
      <p className="form-sub">
        Lanjutkan pengelolaan usahamu bersama tim agen AI.
      </p>

      <AuthInlineAlert feedback={feedback} />

      <div className="field">
        <label className="field-label" htmlFor="login-email">
          Email
        </label>
        <div className="input-group">
          <input
            id="login-email"
            ref={emailRef}
            type="email"
            name="email"
            placeholder="nama@usaha.com"
            autoComplete="email"
            maxLength={MAX_EMAIL}
            aria-invalid={fieldErrors.email ? "true" : undefined}
            aria-describedby={
              fieldErrors.email ? "login-email-error" : undefined
            }
            value={email}
            onChange={(e) => {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
              setFeedback(null);
              setEmail(e.target.value);
            }}
            required
          />
        </div>
        {fieldErrors.email && (
          <p className="field-error" id="login-email-error">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field-label" htmlFor="login-password">
          Kata sandi
        </label>
        <div className="input-group has-toggle">
          <input
            id="login-password"
            ref={passwordRef}
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Kata sandi"
            autoComplete="current-password"
            maxLength={MAX_PASSWORD}
            aria-invalid={fieldErrors.password ? "true" : undefined}
            aria-describedby={
              fieldErrors.password ? "login-password-error" : undefined
            }
            value={password}
            onChange={(e) => {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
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
        {fieldErrors.password && (
          <p className="field-error" id="login-password-error">
            {fieldErrors.password}
          </p>
        )}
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
