"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { SignOutConfirmDialog } from "@/components/auth/SignOutConfirmDialog";
import { CitySelect, JAVA_CITIES } from "@/components/shared/CitySelect";
import {
  getBusinessTypeByTemplateId,
  updateAccountEmail,
  updateAccountPassword,
  updateUserProfileAndBusiness,
  validatePasswordStrength,
} from "@/lib/supabase/auth-service";
import type { BusinessTypeKind } from "@/lib/supabase/types";
import { PasswordStrength } from "@/components/ui/password-strength";
import { useDashboard } from "./DashboardContext";
import "./profile/profile.css";

interface ProfileFormState {
  fullName: string;
  businessName: string;
  description: string;
  city: string;
  address: string;
  phone: string;
  timezone: string;
}

const TIMEZONE_OPTIONS = [
  { value: "Asia/Jakarta", label: "WIB — Waktu Indonesia Barat (Asia/Jakarta)" },
  { value: "Asia/Makassar", label: "WITA — Waktu Indonesia Tengah (Asia/Makassar)" },
  { value: "Asia/Jayapura", label: "WIT — Waktu Indonesia Timur (Asia/Jayapura)" },
] as const;

function toInitials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0]?.[0] || "NV").toUpperCase();
}

function formatTanggalId(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

function formatWaktuId(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function ProfileContent() {
  const {
    user,
    profile,
    business,
    authLoading,
    refreshWorkspace,
    signOut,
    showToast,
  } = useDashboard();

  const [resolvedTemplateType, setResolvedTemplateType] =
    useState<BusinessTypeKind>("goods");
  const [draftEdits, setDraftEdits] = useState<Partial<ProfileFormState>>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Security panel inline edit states
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [pendingEmailNotice, setPendingEmailNotice] = useState<string | null>(
    null
  );

  const [editingPassword, setEditingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Sign out dialog state
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const templateId = business?.template_id ?? null;

  useEffect(() => {
    let active = true;
    getBusinessTypeByTemplateId(templateId)
      .then((t) => {
        if (active) setResolvedTemplateType(t);
      })
      .catch(() => {
        if (active) setResolvedTemplateType("goods");
      });

    return () => {
      active = false;
    };
  }, [templateId]);

  const baseForm = useMemo<ProfileFormState>(() => {
    const fallbackName =
      profile?.full_name ||
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "Pengguna Nova";

    return {
      fullName: fallbackName,
      businessName: business?.name || "Usaha Saya",
      description: business?.description || "",
      city: business?.city || "",
      address: business?.address || "",
      phone: business?.phone || "",
      timezone: business?.timezone || "Asia/Jakarta",
    };
  }, [business, profile?.full_name, user]);

  const formValues = useMemo<ProfileFormState>(
    () => ({
      ...baseForm,
      ...draftEdits,
    }),
    [baseForm, draftEdits]
  );

  const isDirty = useMemo(() => {
    return (
      formValues.fullName !== baseForm.fullName ||
      formValues.businessName !== baseForm.businessName ||
      formValues.description !== baseForm.description ||
      formValues.city !== baseForm.city ||
      formValues.address !== baseForm.address ||
      formValues.phone !== baseForm.phone ||
      formValues.timezone !== baseForm.timezone
    );
  }, [baseForm, formValues]);

  const isDemoAccount = Boolean(profile?.is_demo);
  const currentEmail = user?.email || "-";
  const authProviderRaw =
    (user?.app_metadata?.provider as string | undefined) || "email";
  const authProviderLabel =
    authProviderRaw === "google" ? "Google OAuth" : "Email & Kata Sandi";

  const updateField = <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => {
    setProfileError(null);
    setDraftEdits((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!business?.id || savingProfile) return;

    if (!formValues.fullName.trim()) {
      setProfileError("Nama lengkap pemilik wajib diisi.");
      return;
    }
    if (!formValues.businessName.trim()) {
      setProfileError("Nama usaha wajib diisi.");
      return;
    }
    if (!formValues.description.trim()) {
      setProfileError("Deskripsi usaha wajib diisi.");
      return;
    }
    const trimmedCity = formValues.city.trim();
    const isAllowedCity =
      JAVA_CITIES.includes(trimmedCity) ||
      (Boolean(baseForm.city.trim()) && trimmedCity === baseForm.city.trim());
    if (!trimmedCity || !isAllowedCity) {
      setProfileError("Kota / lokasi usaha wajib dipilih dari daftar.");
      return;
    }
    const phoneDigits = formValues.phone.replace(/\D/g, "");
    if (!phoneDigits || phoneDigits.length < 8 || phoneDigits.length > 15) {
      setProfileError("Nomor telepon usaha wajib diisi (8–15 digit angka).");
      return;
    }
    if (!formValues.address.trim()) {
      setProfileError("Alamat usaha wajib diisi.");
      return;
    }

    setSavingProfile(true);
    setProfileError(null);
    try {
      await updateUserProfileAndBusiness({
        businessId: business.id,
        fullName: formValues.fullName,
        businessName: formValues.businessName,
        description: formValues.description.trim() || null,
        city: formValues.city.trim() || null,
        address: formValues.address.trim() || null,
        phone: formValues.phone.trim() || null,
        timezone: formValues.timezone,
      });

      setDraftEdits({});
      await refreshWorkspace();
      showToast("Profil pemilik dan konteks usaha berhasil disimpan.");
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Gagal menyimpan perubahan profil."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (isDemoAccount || savingEmail) return;

    setEmailError(null);
    setPendingEmailNotice(null);
    setSavingEmail(true);
    try {
      const res = await updateAccountEmail(newEmail);
      setNewEmail("");
      setEditingEmail(false);
      setPendingEmailNotice(
        `Tautan konfirmasi dikirim ke ${res.pendingEmail || newEmail.trim()}. Cek kotak masuk Anda untuk mengaktifkan email baru.`
      );
      showToast("Permintaan ubah email terkirim. Cek kotak masuk Anda.");
    } catch (err) {
      setEmailError(
        err instanceof Error ? err.message : "Gagal memperbarui email."
      );
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (isDemoAccount || savingPassword) return;

    setPasswordError(null);
    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      setPasswordError(strengthError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSavingPassword(true);
    try {
      await updateAccountPassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
      setEditingPassword(false);
      showToast("Kata sandi akun berhasil diperbarui.");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Gagal memperbarui kata sandi."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      setConfirmSignOutOpen(false);
    }
  };

  if (authLoading && !business) {
    return (
      <div className="profile-page" aria-busy="true">
        <div className="profile-skeleton-card" style={{ height: 96 }} />
        <div className="profile-skeleton-stack">
          <div className="profile-skeleton-card" style={{ height: 480 }} />
          <div className="profile-skeleton-card" style={{ height: 360 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      {/* Hero Summary Card */}
      <section className="glass-panel profile-hero-card" aria-label="Ringkasan Profil">
        <div className="profile-hero-left">
          <div className="profile-hero-avatar" aria-hidden="true">
            {toInitials(baseForm.fullName)}
          </div>
          <div className="profile-hero-meta">
            <div className="profile-hero-title-row">
              <h2 className="profile-hero-name">{baseForm.fullName}</h2>
              {isDemoAccount ? (
                <span className="profile-pill is-warn">Akun Demo</span>
              ) : (
                <span className="profile-pill is-live">Pemilik Usaha</span>
              )}
            </div>
            <p className="profile-hero-sub">
              <span>{baseForm.businessName}</span>
              <span aria-hidden="true">·</span>
              <span>{currentEmail}</span>
              <span aria-hidden="true">·</span>
              <span>Bergabung {formatTanggalId(profile?.created_at)}</span>
            </p>
          </div>
        </div>
      </section>

      {isDemoAccount && (
        <div className="profile-notice-banner" role="status">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <div>
            Anda masuk menggunakan Akun Demo Bersama. Perubahan email login dan kata sandi dinonaktifkan demi menjaga keamanan akun demo.
          </div>
        </div>
      )}

      <div className="profile-grid">
        {/* Left Panel: Identitas Pemilik & Profil Usaha */}
        <section className="glass-panel" aria-labelledby="profile-biz-heading">
          <div className="panel-header">
            <h2 id="profile-biz-heading" className="panel-title">
              Identitas Pemilik &amp; Profil Usaha
            </h2>
          </div>

          <div className="panel-body">
            <form className="profile-form" onSubmit={handleSaveProfile} noValidate>
              {profileError && (
                <div className="profile-notice-banner is-error" role="alert">
                  <span>{profileError}</span>
                </div>
              )}

              <div className="field">
                <label htmlFor="profile-full-name">Nama Lengkap Pemilik</label>
                <input
                  id="profile-full-name"
                  type="text"
                  className="text-input"
                  value={formValues.fullName}
                  onChange={(e) => updateField("fullName", e.target.value)}
                  placeholder="Mis. Budi Santoso"
                  maxLength={100}
                  required
                />
              </div>

              <div className="profile-divider" aria-hidden="true" />

              <div className="profile-row-2">
                <div className="field">
                  <label htmlFor="profile-business-name">Nama Usaha</label>
                  <input
                    id="profile-business-name"
                    type="text"
                    className="text-input"
                    value={formValues.businessName}
                    onChange={(e) => updateField("businessName", e.target.value)}
                    placeholder="Mis. Kedai Kopi Senja"
                    maxLength={120}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="profile-business-type">Jenis Usaha</label>
                  <div className="profile-readonly-wrap">
                    <input
                      id="profile-business-type"
                      type="text"
                      className="text-input profile-readonly-input"
                      value={
                        resolvedTemplateType === "service"
                          ? "Jasa / Layanan"
                          : "Produk / Barang"
                      }
                      readOnly
                      aria-readonly="true"
                    />
                    <span className="profile-readonly-icon" aria-hidden="true">
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                  </div>
                  <span className="profile-field-hint">
                    Jenis usaha ditentukan saat setup dan tidak dapat diubah.
                  </span>
                </div>
              </div>

              <div className="field">
                <label htmlFor="profile-business-desc">Deskripsi Usaha</label>
                <textarea
                  id="profile-business-desc"
                  className="profile-textarea"
                  value={formValues.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Jelaskan produk/jasa utama, target pelanggan, dan gaya operasional usaha Anda..."
                  rows={3}
                  maxLength={800}
                  required
                />
              </div>

              <div className="profile-row-2">
                <div className="field">
                  <label htmlFor="profile-business-city">Kota / Lokasi</label>
                  <CitySelect
                    id="profile-business-city"
                    value={formValues.city}
                    legacyCity={baseForm.city}
                    onChange={(cityName) => updateField("city", cityName)}
                  />
                </div>

                <div className="field">
                  <label htmlFor="profile-business-tz">Zona Waktu Operasional</label>
                  <select
                    id="profile-business-tz"
                    className="select-input"
                    value={formValues.timezone}
                    onChange={(e) => updateField("timezone", e.target.value)}
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="profile-row-2">
                <div className="field">
                  <label htmlFor="profile-business-phone">Nomor Telepon Usaha</label>
                  <input
                    id="profile-business-phone"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    className="text-input"
                    value={formValues.phone}
                    onChange={(e) =>
                      updateField(
                        "phone",
                        e.target.value.replace(/\D/g, "").slice(0, 15)
                      )
                    }
                    placeholder="Mis. 081234567890"
                    maxLength={22}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="profile-business-address">Alamat Usaha</label>
                  <input
                    id="profile-business-address"
                    type="text"
                    className="text-input"
                    value={formValues.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    placeholder="Mis. Jl. Braga No. 18"
                    maxLength={200}
                    required
                  />
                </div>
              </div>

              <div className="profile-actions">
                <span className="profile-field-hint">
                  {isDirty
                    ? "Ada perubahan yang belum disimpan."
                    : `Terakhir diperbarui ${formatWaktuId(business?.updated_at)}`}
                </span>
                <div className="profile-actions-btns">
                  <button
                    type="button"
                    className="btn btn-glass"
                    disabled={!isDirty || savingProfile}
                    onClick={() => {
                      setDraftEdits({});
                      setProfileError(null);
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!isDirty || savingProfile}
                  >
                    {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* Right Panel: Keamanan & Akses Akun */}
        <section className="glass-panel" aria-labelledby="profile-security-heading">
          <div className="panel-header">
            <h2 id="profile-security-heading" className="panel-title">
              Keamanan &amp; Akses Akun
            </h2>
          </div>

          <div className="panel-body">
            <div className="profile-sec-list">
              {/* Row 1: Email */}
              <div className="profile-sec-item">
                <div className="profile-sec-row">
                  <div className="profile-sec-info">
                    <span className="profile-sec-label">Email Login</span>
                    <span className="profile-sec-value">{currentEmail}</span>
                  </div>
                  {!editingEmail && (
                    <button
                      type="button"
                      className="btn btn-glass profile-sec-btn"
                      disabled={isDemoAccount}
                      onClick={() => {
                        setEmailError(null);
                        setPendingEmailNotice(null);
                        setEditingEmail(true);
                      }}
                    >
                      Ubah
                    </button>
                  )}
                </div>

                {pendingEmailNotice && (
                  <div className="profile-notice-banner is-success" role="status">
                    <span>{pendingEmailNotice}</span>
                  </div>
                )}

                {editingEmail && (
                  <form
                    className="profile-inline-editor"
                    onSubmit={handleSaveEmail}
                    noValidate
                  >
                    {emailError && (
                      <div className="profile-notice-banner is-error" role="alert">
                        <span>{emailError}</span>
                      </div>
                    )}
                    <div className="field">
                      <label htmlFor="profile-new-email">Email Baru</label>
                      <input
                        id="profile-new-email"
                        type="email"
                        className="text-input"
                        value={newEmail}
                        onChange={(e) => {
                          setEmailError(null);
                          setNewEmail(e.target.value);
                        }}
                        placeholder="nama@usahaanda.com"
                        disabled={savingEmail}
                        autoComplete="email"
                        autoFocus
                      />
                    </div>
                    <div className="profile-inline-actions">
                      <button
                        type="button"
                        className="btn btn-glass profile-sec-btn"
                        disabled={savingEmail}
                        onClick={() => {
                          setEditingEmail(false);
                          setNewEmail("");
                          setEmailError(null);
                        }}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary profile-sec-btn"
                        disabled={savingEmail || !newEmail.trim()}
                      >
                        {savingEmail ? "Mengirim..." : "Simpan Email"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Row 2: Kata Sandi */}
              <div className="profile-sec-item">
                <div className="profile-sec-row">
                  <div className="profile-sec-info">
                    <span className="profile-sec-label">Kata Sandi</span>
                    <span className="profile-sec-value">••••••••••••</span>
                  </div>
                  {!editingPassword && (
                    <button
                      type="button"
                      className="btn btn-glass profile-sec-btn"
                      disabled={isDemoAccount}
                      onClick={() => {
                        setPasswordError(null);
                        setEditingPassword(true);
                      }}
                    >
                      Ubah
                    </button>
                  )}
                </div>

                {editingPassword && (
                  <form
                    className="profile-inline-editor"
                    onSubmit={handleSavePassword}
                    noValidate
                  >
                    {passwordError && (
                      <div className="profile-notice-banner is-error" role="alert">
                        <span>{passwordError}</span>
                      </div>
                    )}
                    <div className="field">
                      <label htmlFor="profile-new-password">Kata Sandi Baru</label>
                      <div className="profile-password-wrap">
                        <input
                          id="profile-new-password"
                          type={showNewPassword ? "text" : "password"}
                          className="text-input"
                          value={newPassword}
                          onChange={(e) => {
                            setPasswordError(null);
                            setNewPassword(e.target.value);
                          }}
                          placeholder="Min. 8 karakter (huruf besar, kecil & angka)"
                          disabled={savingPassword}
                          autoComplete="new-password"
                          autoFocus
                        />
                        <button
                          type="button"
                          className="profile-eye-btn"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword
                              ? "Sembunyikan sandi"
                              : "Tampilkan sandi"
                          }
                        >
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            {showNewPassword ? (
                              <>
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                                <line x1="1" y1="1" x2="23" y2="23" />
                              </>
                            ) : (
                              <>
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </>
                            )}
                          </svg>
                        </button>
                      </div>
                      <PasswordStrength value={newPassword} className="mt-2.5" />
                    </div>

                    <div className="field">
                      <label htmlFor="profile-confirm-password">
                        Konfirmasi Kata Sandi
                      </label>
                      <div className="profile-password-wrap">
                        <input
                          id="profile-confirm-password"
                          type={showConfirmPassword ? "text" : "password"}
                          className="text-input"
                          value={confirmPassword}
                          onChange={(e) => {
                            setPasswordError(null);
                            setConfirmPassword(e.target.value);
                          }}
                          placeholder="Ulangi kata sandi baru"
                          disabled={savingPassword}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          className="profile-eye-btn"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword
                              ? "Sembunyikan konfirmasi sandi"
                              : "Tampilkan konfirmasi sandi"
                          }
                        >
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            {showConfirmPassword ? (
                              <>
                                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                                <line x1="1" y1="1" x2="23" y2="23" />
                              </>
                            ) : (
                              <>
                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                <circle cx="12" cy="12" r="3" />
                              </>
                            )}
                          </svg>
                        </button>
                      </div>
                      {confirmPassword.length > 0 && (
                        <p
                          className={`mt-1.5 text-[11.5px] sm:text-[12px] font-medium ${
                            confirmPassword === newPassword
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                          aria-live="polite"
                        >
                          {confirmPassword === newPassword
                            ? "Kata sandi cocok."
                            : "Kata sandi belum sama."}
                        </p>
                      )}
                    </div>

                    <div className="profile-inline-actions">
                      <button
                        type="button"
                        className="btn btn-glass profile-sec-btn"
                        disabled={savingPassword}
                        onClick={() => {
                          setEditingPassword(false);
                          setNewPassword("");
                          setConfirmPassword("");
                          setPasswordError(null);
                        }}
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary profile-sec-btn"
                        disabled={
                          savingPassword || !newPassword || !confirmPassword
                        }
                      >
                        {savingPassword ? "Menyimpan..." : "Simpan Sandi"}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Row 3: Sesi Aktif */}
              <div className="profile-sec-item">
                <div className="profile-session-meta">
                  <div className="profile-session-line">
                    <span>Metode Masuk</span>
                    <span>{authProviderLabel}</span>
                  </div>
                  <div className="profile-session-line">
                    <span>Login Terakhir</span>
                    <span>{formatWaktuId(user?.last_sign_in_at)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={() => setConfirmSignOutOpen(true)}
                >
                  Keluar dari Akun
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <SignOutConfirmDialog
        open={confirmSignOutOpen}
        isLoading={signingOut}
        onCancel={() => {
          if (!signingOut) setConfirmSignOutOpen(false);
        }}
        onConfirm={() => {
          void handleConfirmSignOut();
        }}
      />
    </div>
  );
}
