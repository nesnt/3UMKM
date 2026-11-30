"use client";

import { useState, type FormEvent } from "react";
import {
  DEMO_ACCOUNT_EMAIL,
  sendPasswordResetEmail,
  signInWithDemoAccount,
  signInWithEmail,
  type AuthActionResult,
} from "@/lib/supabase/auth-service";

interface LoginFormProps {
  onSuccess: (result: AuthActionResult) => void;
  onSwitchToRegister: () => void;
  onNotify: (message: string, isError?: boolean) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm({
  onSuccess,
  onSwitchToRegister,
  onNotify,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      onNotify("Isi email dan kata sandi terlebih dahulu.", true);
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      onNotify("Format email belum benar.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signInWithEmail(trimmedEmail, password);
      onNotify(`Selamat datang kembali, ${result.fullName}.`);
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal masuk. Periksa email dan kata sandi.";
      onNotify(msg, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      onNotify("Masukkan email yang valid terlebih dahulu untuk reset kata sandi.", true);
      return;
    }
    try {
      await sendPasswordResetEmail(trimmedEmail);
      onNotify("Tautan atur ulang kata sandi dikirim ke emailmu.");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mengirim tautan reset.";
      onNotify(msg, true);
    }
  };

  const handleDemoLogin = async () => {
    setIsSubmitting(true);
    try {
      setEmail(DEMO_ACCOUNT_EMAIL);
      onNotify("Masuk ke akun demo UMKM...");
      const result = await signInWithDemoAccount();
      onNotify(`Berhasil masuk sebagai ${result.fullName}. Membuka dashboard...`);
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal masuk ke akun demo.";
      onNotify(msg, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Masuk ke Nova</h1>
      <p className="form-sub">
        Lanjutkan pengelolaan usahamu bersama tim agen AI.
      </p>

      <div className="input-group">
        <input
          type="email"
          name="email"
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="input-group has-toggle">
        <input
          type={showPassword ? "text" : "password"}
          name="password"
          placeholder="Kata sandi"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button
          type="button"
          className={`toggle-password${showPassword ? " on" : ""}`}
          aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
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

      <div className="form-options">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          />
          Ingat saya
        </label>
        <button
          type="button"
          className="forgot-link"
          onClick={handleForgotPassword}
        >
          Lupa kata sandi?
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
