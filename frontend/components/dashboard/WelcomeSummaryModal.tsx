"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  getDashboardWelcomeSummary,
  isWelcomeModalDismissedLocally,
  type DashboardWelcomeSummaryData,
} from "@/lib/supabase/auth-service";
import { useDashboard } from "./DashboardContext";
import { useOrchestrator } from "./OrchestratorContext";
import {
  CATALOG_AGENTS,
  getInitialActiveCodesForProblems,
} from "./katalog-agent/agentCatalog";
import { AgentAvatar } from "./katalog-agent/AgentAvatar";

const TZ_LABELS: Record<string, string> = {
  "Asia/Jakarta": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
};

const AUTONOMY_LABELS: Record<string, string> = {
  ask_first: "Tanyakan semua terlebih dahulu",
  allow_all: "Izinkan semua",
};

const TONE_LABELS: Record<string, string> = {
  friendly: "Ramah",
  casual: "Santai",
  formal: "Formal",
};

const WA_PROVIDER_LABELS: Record<string, string> = {
  fonnte: "Fonnte",
  meta_cloud: "Meta Cloud",
  twilio: "Twilio",
};

export function WelcomeSummaryModal() {
  const router = useRouter();
  const { business, profile, authLoading, dismissWelcomeModal, showToast } =
    useDashboard();
  const { catalogAgents, problemCodes } = useOrchestrator();

  const dismissedLocally = business?.id
    ? isWelcomeModalDismissedLocally(business.id)
    : false;
  const demoDismissedInSession =
    Boolean(profile?.is_demo) &&
    typeof window !== "undefined" &&
    window.sessionStorage.getItem("nova_demo_welcome_dismissed") === "1";

  const shouldOpen = Boolean(
    !authLoading &&
      business &&
      business.onboarding_completed_at &&
      !business.welcome_dismissed_at &&
      !dismissedLocally &&
      !demoDismissedInSession
  );

  const [summary, setSummary] = useState<DashboardWelcomeSummaryData | null>(
    null
  );
  const [isClosing, setIsClosing] = useState(false);

  const businessId = business?.id;
  const businessName = business?.name;
  const businessCity = business?.city;
  const businessTimezone = business?.timezone;
  const businessTemplateId = business?.template_id;

  useEffect(() => {
    if (!shouldOpen || !businessId) return;
    let active = true;

    void getDashboardWelcomeSummary({
      id: businessId,
      name: businessName || "Usaha Saya",
      city: businessCity ?? null,
      timezone: businessTimezone || "Asia/Jakarta",
      template_id: businessTemplateId ?? null,
    })
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) {
          setSummary({
            businessName: businessName || "Usaha Saya",
            businessType: "goods",
            city: businessCity ?? null,
            timezone: businessTimezone || "Asia/Jakarta",
            problems: [],
            autonomyMode: "ask_first",
            tone: "friendly",
            workStart: "08:00",
            workEnd: "17:00",
            reportActive: false,
            sendTime: null,
            waProvider: null,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    shouldOpen,
    businessId,
    businessName,
    businessCity,
    businessTimezone,
    businessTemplateId,
  ]);

  const handleDismiss = useCallback(async () => {
    if (isClosing) return;
    setIsClosing(true);
    await dismissWelcomeModal();
    setIsClosing(false);
    showToast("Selamat bekerja bersama tim agen AI!");
  }, [dismissWelcomeModal, isClosing, showToast]);

  const handleEditSetup = useCallback(async () => {
    if (isClosing) return;
    setIsClosing(true);
    await dismissWelcomeModal();
    setIsClosing(false);
    router.push("/setup?edit=1");
  }, [dismissWelcomeModal, isClosing, router]);

  useEffect(() => {
    if (!shouldOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        void handleDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shouldOpen, handleDismiss]);

  if (!shouldOpen || !summary) return null;

  const isService = summary.businessType === "service";
  const tzShort = TZ_LABELS[summary.timezone] || summary.timezone;

  const activeCodeSet =
    catalogAgents.length > 0
      ? new Set(catalogAgents.filter((a) => a.is_active).map((a) => a.code))
      : getInitialActiveCodesForProblems(problemCodes);
  const activeAgents = CATALOG_AGENTS.filter(
    (a) => !a.lockedActive && activeCodeSet.has(a.backendCode)
  );

  return (
    <div
      className="welcome-modal-scrim is-open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-summary-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          void handleDismiss();
        }
      }}
    >
      <div className="welcome-modal">
        <div className="welcome-modal-grabber" aria-hidden="true" />

        <div className="welcome-modal-head">
          <div>
            <h2 id="welcome-summary-title">Nova siap bekerja untukmu</h2>
            <p>
              Berikut rangkuman kantor dan tim agen AI yang sudah disesuaikan
              untuk usahamu.
            </p>
          </div>
          <button
            type="button"
            className="welcome-modal-close"
            aria-label="Tutup modal rangkuman"
            disabled={isClosing}
            onClick={() => void handleDismiss()}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <div className="welcome-modal-body">
          <div className="welcome-biz-hero">
            <div className="welcome-biz-ic" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6" />
              </svg>
            </div>
            <div className="welcome-biz-meta">
              <b>{summary.businessName}</b>
              <span>
                {isService ? "Jasa (Layanan)" : "Produk (Barang)"}
                {summary.city ? ` · ${summary.city}` : ""} · {tzShort}
              </span>
            </div>
          </div>

          <div className="welcome-card">
            <h3>{activeAgents.length} agen AI siap bekerja</h3>
            {activeAgents.length > 0 ? (
              <div className="welcome-agents">
                {activeAgents.map((agent) => (
                  <div key={agent.id} className="welcome-agent">
                    <div
                      className="welcome-agent-avatar"
                      style={
                        {
                          "--c1": agent.warna[0],
                          "--c2": agent.warna[1],
                        } as React.CSSProperties
                      }
                    >
                      <AgentAvatar spec={agent.avatar} agentId={agent.id} />
                    </div>

                    <div className="welcome-agent-info">
                      <div className="welcome-agent-top">
                        <div className="welcome-agent-title">
                          <b>{agent.nama}</b>
                          <span className="welcome-agent-role">
                            {agent.kategori}
                          </span>
                        </div>
                        <span className="welcome-agent-live">
                          <i className="dot" />
                          Aktif
                        </span>
                      </div>
                      <p className="welcome-agent-task">{agent.ringkas}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="welcome-empty">
                Belum ada agen yang diaktifkan. Kamu bisa mengaktifkannya lewat
                Katalog Agent.
              </p>
            )}
          </div>

          <div className="welcome-sum-grid">
            <div className="welcome-card">
              <h3>Fokus masalah utama</h3>
              {summary.problems.length > 0 ? (
                <ul>
                  {summary.problems.map((label) => (
                    <li key={label}>
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="welcome-empty">
                  Belum ada prioritas khusus dipilih.
                </p>
              )}
            </div>

            <div className="welcome-card">
              <h3>Pengaturan agen</h3>
              <div className="welcome-kv">
                Kemandirian
                <b>
                  {AUTONOMY_LABELS[summary.autonomyMode] ||
                    summary.autonomyMode}
                </b>
              </div>
              <div className="welcome-kv">
                Gaya bicara
                <b>{TONE_LABELS[summary.tone] || summary.tone}</b>
              </div>
              <div className="welcome-kv">
                Jam kerja
                <b>
                  {summary.workStart} – {summary.workEnd}
                </b>
              </div>
              <div className="welcome-kv">
                Laporan harian
                <b>
                  {summary.reportActive && summary.sendTime
                    ? `Aktif, ${summary.sendTime}`
                    : "Nonaktif"}
                </b>
              </div>
              <div className="welcome-kv">
                WhatsApp
                <b>
                  {summary.waProvider
                    ? `Terhubung (${WA_PROVIDER_LABELS[summary.waProvider] || summary.waProvider})`
                    : "Belum terhubung"}
                </b>
              </div>
            </div>
          </div>
        </div>

        <div className="welcome-modal-foot">
          <button
            type="button"
            className="btn btn-glass"
            disabled={isClosing}
            onClick={() => void handleEditSetup()}
          >
            Ubah Setup
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isClosing}
            onClick={() => void handleDismiss()}
          >
            <span>Mulai Kelola Kantor</span>
            <svg
              width="16"
              height="16"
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
          </button>
        </div>
      </div>
    </div>
  );
}
