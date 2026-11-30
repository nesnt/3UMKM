"use client";

import { useState, type FormEvent } from "react";
import {
  signUpWithEmail,
  type AuthActionResult,
} from "@/lib/supabase/auth-service";

interface RegisterFormProps {
  onSuccess: (result: AuthActionResult) => void;
  onSwitchToLogin: () => void;
  onNotify: (message: string, isError?: boolean) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterForm({
  onSuccess,
  onSwitchToLogin,
  onNotify,
}: RegisterFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password) {
      onNotify("Lengkapi nama lengkap, email, dan kata sandi.", true);
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      onNotify("Format email belum benar.", true);
      return;
    }
    if (password.length < 6) {
      onNotify("Kata sandi minimal 6 karakter.", true);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signUpWithEmail(trimmedName, trimmedEmail, password);
      onNotify(`Akun ${trimmedName} berhasil dibuat. Lanjut setup usaha.`);
      onSuccess(result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Gagal mendaftarkan akun baru.";
      onNotify(msg, true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h1>Buat akun Nova</h1>
      <p className="form-sub">
        Daftar singkat untuk menyiapkan profil dan ruang kerja usahamu.
      </p>

      <div className="input-group">
        <input
          type="text"
          name="full_name"
          placeholder="Nama lengkap"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
      </div>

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
          placeholder="Kata sandi (min. 6 karakter)"
          autoComplete="new-password"
          minLength={6}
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
