"use client";

import { useEffect, useState } from "react";
import {
  connectWhatsAppBot,
  disconnectWhatsAppBot,
  fetchBusinessOrchestratorContext,
  testWhatsAppBot,
  updateOrchestratorPreferences,
  updateReportSchedule,
  type WhatsAppConnectionInfo,
} from "@/lib/orchestrator/client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useDashboard } from "./DashboardContext";
import "./settings/settings.css";

const WA_STATUS_LABEL: Record<string, string> = {
  connected: "Terhubung",
  pending: "Menunggu Aktivasi",
  disconnected: "Terputus",
  error: "Gagal Terhubung",
};

export function SettingsContent() {
  const { business, authLoading, showToast } = useDashboard();
  const businessId = business?.id ?? null;

  const [loading, setLoading] = useState(true);

  // 1. WhatsApp Bot State
  const [waConn, setWaConn] = useState<WhatsAppConnectionInfo | null>(null);
  const [waPhone, setWaPhone] = useState("");
  const [waBusy, setWaBusy] = useState<"connect" | "test" | "disconnect" | null>(
    null
  );

  // 2. Agent Preferences State
  const [autonomyMode, setAutonomyMode] = useState<"ask_first" | "allow_all">(
    "ask_first"
  );
  const [tone, setTone] = useState<"friendly" | "casual" | "formal">("friendly");
  const [workStart, setWorkStart] = useState("08:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [savingPref, setSavingPref] = useState(false);

  // 3. Report Schedule State
  const [reportActive, setReportActive] = useState(false);
  const [sendTime, setSendTime] = useState("20:00");
  const [savingSchedule, setSavingSchedule] = useState(false);

  useEffect(() => {
    if (authLoading || !businessId) {
      if (!authLoading) setLoading(false);
      return;
    }

    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      try {
        // Load directly from Supabase so page works even if backend is sleeping
        const supabase = getSupabaseBrowserClient();
        const [waRes, prefRes, repRes] = await Promise.all([
          supabase
            .from("whatsapp_connections")
            .select(
              "business_id, phone_number, provider, status, connected_at, last_checked_at"
            )
            .eq("business_id", businessId)
            .maybeSingle(),
          supabase
            .from("agent_preferences")
            .select("autonomy_mode, tone, work_start, work_end")
            .eq("business_id", businessId)
            .maybeSingle(),
          supabase
            .from("report_schedules")
            .select("id, is_active, send_time")
            .eq("business_id", businessId)
            .maybeSingle(),
        ]);

        if (!active) return;

        if (waRes.data) {
          const info = waRes.data as WhatsAppConnectionInfo;
          setWaConn(info);
          setWaPhone(info.phone_number || "");
        }
        if (prefRes.data) {
          setAutonomyMode(
            prefRes.data.autonomy_mode === "allow_all"
              ? "allow_all"
              : "ask_first"
          );
          if (
            prefRes.data.tone === "casual" ||
            prefRes.data.tone === "formal" ||
            prefRes.data.tone === "friendly"
          ) {
            setTone(prefRes.data.tone);
          }
          if (prefRes.data.work_start) setWorkStart(prefRes.data.work_start);
          if (prefRes.data.work_end) setWorkEnd(prefRes.data.work_end);
        }
        if (repRes.data) {
          setReportActive(Boolean(repRes.data.is_active));
          if (repRes.data.send_time) {
            setSendTime(String(repRes.data.send_time).slice(0, 5));
          }
        }

        // Refresh from backend context if online
        try {
          const ctx = await fetchBusinessOrchestratorContext(businessId);
          if (!active) return;
          if (ctx.whatsapp_connection) {
            setWaConn(ctx.whatsapp_connection);
            setWaPhone(ctx.whatsapp_connection.phone_number || "");
          }
          if (ctx.report_schedule) {
            setReportActive(Boolean(ctx.report_schedule.is_active));
            if (ctx.report_schedule.send_time) {
              setSendTime(String(ctx.report_schedule.send_time).slice(0, 5));
            }
          }
        } catch {
          // Backend offline: Supabase values already hydrated
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, [authLoading, businessId]);

  const handleConnectWa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || waBusy) return;
    const digits = waPhone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      showToast("Masukkan nomor WhatsApp 10–15 digit (misal 0812xxx / 62812xxx).");
      return;
    }
    setWaBusy("connect");
    try {
      const res = await connectWhatsAppBot(businessId, digits);
      setWaConn(res.connection);
      setWaPhone(res.connection.phone_number);
      if (res.delivery?.simulated) {
        showToast(
          "Nomor tersimpan & status aktif (mode simulasi lokal: WA_API_TOKEN belum diisi di backend)."
        );
      } else if (res.delivery?.sent) {
        showToast("WhatsApp terhubung! Bot Bima sudah mengirim sapaan ke nomor Anda.");
      } else {
        showToast("Nomor tersimpan, namun pesan sapaan gagal terkirim dari gateway.");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghubungkan WhatsApp."
      );
    } finally {
      setWaBusy(null);
    }
  };

  const handleTestWa = async () => {
    if (!businessId || waBusy) return;
    setWaBusy("test");
    try {
      const res = await testWhatsAppBot(businessId);
      if (res.delivery?.simulated) {
        showToast("Tes koneksi dicatat (WA_API_TOKEN belum diisi di backend).");
      } else if (res.delivery?.sent) {
        showToast(`Pesan tes berhasil dikirim ke ${res.phone_number}.`);
      } else {
        showToast("Gagal mengirim pesan tes melalui gateway WhatsApp.");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal mengirim tes WhatsApp.");
    } finally {
      setWaBusy(null);
    }
  };

  const handleDisconnectWa = async () => {
    if (!businessId || waBusy) return;
    setWaBusy("disconnect");
    try {
      const res = await disconnectWhatsAppBot(businessId);
      setWaConn(res.connection);
      showToast("Koneksi Bot WhatsApp telah diputuskan.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memutuskan koneksi WhatsApp."
      );
    } finally {
      setWaBusy(null);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || savingPref) return;
    setSavingPref(true);
    try {
      try {
        await updateOrchestratorPreferences(businessId, {
          autonomy_mode: autonomyMode,
          tone,
          work_start: workStart,
          work_end: workEnd,
        });
      } catch {
        const supabase = getSupabaseBrowserClient();
        const { error } = await supabase
          .from("agent_preferences")
          .update({
            autonomy_mode: autonomyMode,
            tone,
            work_start: workStart,
            work_end: workEnd,
          })
          .eq("business_id", businessId);
        if (error) throw error;
      }
      showToast("Preferensi cara kerja AI Agent berhasil disimpan.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan preferensi."
      );
    } finally {
      setSavingPref(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessId || savingSchedule) return;
    setSavingSchedule(true);
    try {
      try {
        await updateReportSchedule(businessId, {
          is_active: reportActive,
          send_time: sendTime,
        });
      } catch {
        const supabase = getSupabaseBrowserClient();
        const { data: existing } = await supabase
          .from("report_schedules")
          .select("id")
          .eq("business_id", businessId)
          .maybeSingle();
        if (existing?.id) {
          const { error } = await supabase
            .from("report_schedules")
            .update({ is_active: reportActive, send_time: sendTime })
            .eq("id", existing.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("report_schedules").insert({
            business_id: businessId,
            is_active: reportActive,
            send_time: sendTime,
          });
          if (error) throw error;
        }
      }
      showToast("Jadwal laporan harian berhasil diperbarui.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan jadwal laporan."
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  if (loading) {
    return (
      <section className="stg-page">
        <p className="stg-subtitle">Memuat pengaturan bisnis...</p>
      </section>
    );
  }

  const waStatus = waConn?.status ?? "disconnected";

  return (
    <section className="stg-page">
      <header className="stg-header">
        <div>
          <h1 className="stg-title">Pengaturan Workspace & Bot WhatsApp</h1>
          <p className="stg-subtitle">
            Kelola akses Command Center lewat WhatsApp, perilaku AI Agent, dan
            jadwal laporan harian untuk {business?.name || "usaha Anda"}.
          </p>
        </div>
      </header>

      <div className="stg-grid">
        {/* 1. Panel Bot WhatsApp */}
        <form className="stg-card" onSubmit={(e) => void handleConnectWa(e)}>
          <div className="stg-card-head">
            <div>
              <h2 className="stg-card-title">
                Bot WhatsApp Terpusat (Akses Alternatif)
              </h2>
              <p className="stg-card-desc">
                Masukkan nomor WhatsApp Anda. Bot Admin Nova akan langsung
                menyapa duluan agar Anda bisa memberi perintah ke Bima langsung
                dari chat WA.
              </p>
            </div>
            <span className="stg-badge" data-status={waStatus}>
              {WA_STATUS_LABEL[waStatus] ?? waStatus}
            </span>
          </div>

          <div className="stg-field">
            <label htmlFor="stg-wa-phone">Nomor WhatsApp Pemilik</label>
            <input
              id="stg-wa-phone"
              type="tel"
              inputMode="numeric"
              className="stg-input"
              placeholder="0812xxxxxxxx atau 62812xxxxxxxx"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value.replace(/\D/g, ""))}
              maxLength={15}
              required
            />
            {waConn?.connected_at && (
              <p className="stg-meta">
                Terhubung sejak{" "}
                {new Date(waConn.connected_at).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            )}
          </div>

          <div className="stg-actions">
            <button
              type="submit"
              className="stg-btn stg-btn-primary"
              disabled={Boolean(waBusy) || !businessId}
            >
              {waBusy === "connect"
                ? "Menghubungkan..."
                : "Hubungkan & Sapa Sekarang"}
            </button>
            {waConn && waConn.status !== "disconnected" && (
              <>
                <button
                  type="button"
                  className="stg-btn"
                  disabled={Boolean(waBusy)}
                  onClick={() => void handleTestWa()}
                >
                  {waBusy === "test" ? "Mengirim..." : "Kirim Pesan Tes"}
                </button>
                <button
                  type="button"
                  className="stg-btn stg-btn-danger"
                  disabled={Boolean(waBusy)}
                  onClick={() => void handleDisconnectWa()}
                >
                  {waBusy === "disconnect"
                    ? "Memutus..."
                    : "Putuskan Koneksi"}
                </button>
              </>
            )}
          </div>

          <div className="stg-examples">
            <strong>Contoh perintah yang bisa dikirim lewat WhatsApp:</strong>
            <ul>
              <li>Catat transaksi: <em>&ldquo;Catat pengeluaran Rp 50.000 beli kemasan&rdquo;</em> atau kirim foto nota</li>
              <li>Kelola stok: <em>&ldquo;Tambah stok Kopi Susu 10 botol&rdquo;</em> atau <em>&ldquo;Cek stok menipis&rdquo;</em></li>
              <li>Laporan &amp; promo: <em>&ldquo;Rekap kas minggu ini&rdquo;</em> / <em>&ldquo;Buatkan poster promo akhir pekan&rdquo;</em></li>
              <li>Konfirmasi cepat: Balas <strong>SETUJU</strong> atau <strong>TOLAK</strong> saat ada draf persetujuan</li>
            </ul>
          </div>
        </form>

        {/* 2. Panel Cara Kerja AI Agent */}
        <form
          className="stg-card"
          onSubmit={(e) => void handleSavePreferences(e)}
        >
          <div className="stg-card-head">
            <div>
              <h2 className="stg-card-title">Cara Kerja AI Agent</h2>
              <p className="stg-card-desc">
                Atur apakah agent meminta persetujuan terlebih dahulu sebelum
                mengubah data, gaya bahasa balasan, dan jam operasional.
              </p>
            </div>
          </div>

          <div className="stg-row-2">
            <label className="stg-field">
              <span className="stg-label">Mode Otonomi</span>
              <select
                className="stg-select"
                value={autonomyMode}
                onChange={(e) =>
                  setAutonomyMode(
                    e.target.value === "allow_all" ? "allow_all" : "ask_first"
                  )
                }
              >
                <option value="ask_first">
                  Tanya Persetujuan Pemilik (Disarankan)
                </option>
                <option value="allow_all">
                  Eksekusi Otomatis Tanpa Konfirmasi
                </option>
              </select>
            </label>

            <label className="stg-field">
              <span className="stg-label">Gaya Bahasa Agent</span>
              <select
                className="stg-select"
                value={tone}
                onChange={(e) =>
                  setTone(
                    e.target.value === "casual" || e.target.value === "formal"
                      ? e.target.value
                      : "friendly"
                  )
                }
              >
                <option value="friendly">Ramah &amp; Hangat (Friendly)</option>
                <option value="casual">Santai (Casual)</option>
                <option value="formal">Resmi &amp; Rapi (Formal)</option>
              </select>
            </label>
          </div>

          <div className="stg-row-2">
            <label className="stg-field">
              <span className="stg-label">Jam Mulai Kerja</span>
              <input
                type="time"
                className="stg-input"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
              />
            </label>
            <label className="stg-field">
              <span className="stg-label">Jam Selesai Kerja</span>
              <input
                type="time"
                className="stg-input"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
              />
            </label>
          </div>

          <div className="stg-actions">
            <button
              type="submit"
              className="stg-btn stg-btn-primary"
              disabled={savingPref || !businessId}
            >
              {savingPref ? "Menyimpan..." : "Simpan Preferensi"}
            </button>
          </div>
        </form>

        {/* 3. Panel Jadwal Laporan Harian */}
        <form className="stg-card" onSubmit={(e) => void handleSaveSchedule(e)}>
          <div className="stg-card-head">
            <div>
              <h2 className="stg-card-title">Jadwal Laporan Harian</h2>
              <p className="stg-card-desc">
                Atur pengiriman ringkasan performa kas &amp; stok harian otomatis.
              </p>
            </div>
          </div>

          <label className="stg-toggle-row">
            <span>Aktifkan ringkasan laporan harian</span>
            <input
              type="checkbox"
              checked={reportActive}
              onChange={(e) => setReportActive(e.target.checked)}
            />
          </label>

          {reportActive && (
            <label className="stg-field">
              <span className="stg-label">Waktu Pengiriman</span>
              <input
                type="time"
                className="stg-input"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
              />
            </label>
          )}

          <div className="stg-actions">
            <button
              type="submit"
              className="stg-btn stg-btn-primary"
              disabled={savingSchedule || !businessId}
            >
              {savingSchedule ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
