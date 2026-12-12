"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import {
  resendSignUpConfirmation,
  signUpWithEmail,
  validatePasswordStrength,
  type AuthActionResult,
} from "@/lib/supabase/auth-service";
import {
  AuthInlineAlert,
  type AuthInlineFeedback,
} from "./AuthInlineAlert";
import { PasswordStrength } from "@/components/ui/password-strength";

interface RegisterFormProps {
  isActive?: boolean;
  onSuccess: (result: AuthActionResult) => void;
  onSwitchToLogin: () => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Batas panjang isian, sama dengan batas yang dipakai server. */
const MAX_NAME = 80;
const MAX_EMAIL = 254;
const MAX_PASSWORD = 72;

type RegisterField = "fullName" | "email" | "password" | "confirmPassword";

export function RegisterForm({
  isActive = true,
  onSuccess,
  onSwitchToLogin,
}: RegisterFormProps) {
  const Heading = isActive ? "h1" : "h2";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<AuthInlineFeedback | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RegisterField, string>>
  >({});
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(
    null
  );
  const [resending, setResending] = useState(false);

  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  const clearFieldError = (field: RegisterField) => {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    setFeedback(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const nextErrors: Partial<Record<RegisterField, string>> = {};

    if (!trimmedName) {
      nextErrors.fullName = "Isi nama lengkapmu dulu.";
    }
    if (!trimmedEmail) {
      nextErrors.email = "Isi emailmu dulu.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = "Format email belum benar, contoh: nama@usaha.com.";
    }
    if (!password) {
      nextErrors.password = "Buat kata sandi dulu.";
    } else {
      const strengthError = validatePasswordStrength(password);
      if (strengthError) {
        nextErrors.password = strengthError;
      }
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Ulangi kata sandi dulu.";
    } else if (!nextErrors.password && password !== confirmPassword) {
      nextErrors.confirmPassword = "Kata sandi belum sama. Ulangi sekali lagi.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFeedback(null);
      const firstInvalid = (
        ["fullName", "email", "password", "confirmPassword"] as const
      ).find((field) => nextErrors[field]);
      const refs: Record<RegisterField, RefObject<HTMLInputElement | null>> = {
          fullName: fullNameRef,
          email: emailRef,
          password: passwordRef,
          confirmPassword: confirmPasswordRef,
        };
      if (firstInvalid) refs[firstInvalid].current?.focus();
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const result = await signUpWithEmail(trimmedName, trimmedEmail, password);
      if (result.needsEmailConfirmation) {
        setPendingConfirmEmail(result.email);
        setFeedback({
          message: `Cek kotak masuk ${result.email}. Klik tautan verifikasi untuk melanjutkan.`,
          tone: "success",
        });
        return;
      }
      setFeedback({
        message: `Akun ${trimmedName} berhasil dibuat. Lanjut setup usaha...`,
        tone: "success",
      });
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mendaftarkan akun baru.";
      setFeedback({ message: msg, tone: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!pendingConfirmEmail || resending) return;
    setResending(true);
    setFeedback(null);
    try {
      await resendSignUpConfirmation(pendingConfirmEmail);
      setFeedback({
        message: "Tautan konfirmasi baru telah dikirim ke emailmu.",
        tone: "success",
      });
    } catch (err) {
      setFeedback({
        message:
          err instanceof Error
            ? err.message
            : "Gagal mengirim ulang tautan.",
        tone: "error",
      });
    } finally {
      setResending(false);
    }
  };

  if (pendingConfirmEmail) {
    return (
      <div className="auth-form" style={{ justifyContent: "center" }}>
        <Heading>Verifikasi emailmu</Heading>
        <p className="form-sub">
          Tautan aktivasi telah dikirim ke <strong>{pendingConfirmEmail}</strong>.
          Klik tautan di kotak masukmu untuk melanjutkan setup usaha. Kalau email
          tidak masuk, periksa ejaan alamatnya dan folder spam.
        </p>

        <AuthInlineAlert feedback={feedback} />

        <div className="social-container" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="btn-primary"
            style={{ width: "100%" }}
            disabled={resending}
            onClick={() => void handleResend()}
          >
            <span>
              {resending ? "Mengirim ulang..." : "Kirim Ulang Tautan"}
            </span>
          </button>
        </div>

        <div className="social-container" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="social-btn"
            onClick={() => {
              setPendingConfirmEmail(null);
              setFeedback(null);
              onSwitchToLogin();
            }}
          >
            Kembali ke Masuk
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <Heading>Buat akun Nova</Heading>
      <p className="form-sub">
        Daftar singkat untuk menyiapkan profil dan ruang kerja usahamu.
      </p>

      <AuthInlineAlert feedback={feedback} />

      <div className="field">
        <label className="field-label" htmlFor="register-full-name">
          Nama lengkap
        </label>
        <div className="input-group">
          <input
            id="register-full-name"
            ref={fullNameRef}
            type="text"
            name="full_name"
            placeholder="Nama lengkap"
            autoComplete="name"
            maxLength={MAX_NAME}
            aria-invalid={fieldErrors.fullName ? "true" : undefined}
            aria-describedby={
              fieldErrors.fullName ? "register-full-name-error" : undefined
            }
            value={fullName}
            onChange={(e) => {
              clearFieldError("fullName");
              setFullName(e.target.value);
            }}
            required
          />
        </div>
        {fieldErrors.fullName && (
          <p className="field-error" id="register-full-name-error">
            {fieldErrors.fullName}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field-label" htmlFor="register-email">
          Email
        </label>
        <div className="input-group">
          <input
            id="register-email"
            ref={emailRef}
            type="email"
            name="email"
            placeholder="nama@usaha.com"
            autoComplete="email"
            maxLength={MAX_EMAIL}
            aria-invalid={fieldErrors.email ? "true" : undefined}
            aria-describedby={
              fieldErrors.email ? "register-email-error" : undefined
            }
            value={email}
            onChange={(e) => {
              clearFieldError("email");
              setEmail(e.target.value);
            }}
            required
          />
        </div>
        {fieldErrors.email && (
          <p className="field-error" id="register-email-error">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field-label" htmlFor="register-password">
          Kata sandi
        </label>
        <div className="input-group has-toggle">
          <input
            id="register-password"
            ref={passwordRef}
            type={showPassword ? "text" : "password"}
            name="password"
            placeholder="Kata sandi (min. 8 karakter, huruf besar/kecil & angka)"
            autoComplete="new-password"
            minLength={8}
            maxLength={MAX_PASSWORD}
            aria-invalid={fieldErrors.password ? "true" : undefined}
            aria-describedby={
              fieldErrors.password ? "register-password-error" : undefined
            }
            value={password}
            onChange={(e) => {
              clearFieldError("password");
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
            {showPassword ? (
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
            )}
          </button>
        </div>
        {fieldErrors.password && (
          <p className="field-error" id="register-password-error">
            {fieldErrors.password}
          </p>
        )}
      </div>

      {password.length > 0 && (
        <div className="input-group !mt-0.5 !mb-2 text-left">
          <PasswordStrength value={password} />
        </div>
      )}

      <div className="field">
        <label className="field-label" htmlFor="register-confirm-password">
          Ulangi kata sandi
        </label>
        <div className="input-group">
          <input
            id="register-confirm-password"
            ref={confirmPasswordRef}
            type={showPassword ? "text" : "password"}
            name="confirm_password"
            placeholder="Ulangi kata sandi"
            autoComplete="new-password"
            minLength={8}
            maxLength={MAX_PASSWORD}
            aria-invalid={fieldErrors.confirmPassword ? "true" : undefined}
            aria-describedby={
              fieldErrors.confirmPassword
                ? "register-confirm-password-error"
                : undefined
            }
            value={confirmPassword}
            onChange={(e) => {
              clearFieldError("confirmPassword");
              setConfirmPassword(e.target.value);
            }}
            required
          />
        </div>
        {fieldErrors.confirmPassword && (
          <p className="field-error" id="register-confirm-password-error">
            {fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      {confirmPassword.length > 0 && (
        <div className="input-group !mt-0 !mb-2 text-left">
          <p
            className={`text-[11.5px] sm:text-[12px] font-medium ${
              confirmPassword === password
                ? "text-emerald-400"
                : "text-red-400"
            }`}
            aria-live="polite"
          >
            {confirmPassword === password
              ? "Kata sandi cocok."
              : "Kata sandi belum sama."}
          </p>
        </div>
      )}

      <button type="submit" className="btn-primary" disabled={isSubmitting}>
        <span>{isSubmitting ? "Membuat akun..." : "Daftar"}</span>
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

      <p className="mobile-switch">
        Sudah punya akun?
        <button type="button" onClick={onSwitchToLogin}>
          Masuk
        </button>
      </p>
    </form>
  );
}
