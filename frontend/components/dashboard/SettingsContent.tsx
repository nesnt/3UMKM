"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  connectWhatsAppBot,
  disconnectWhatsAppBot,
  fetchBusinessSettings,
  testWhatsAppBot,
  triggerDailyReportRun,
  updateBusinessProblems,
  updateOrchestratorPreferences,
  updateReportSchedule,
  type WhatsAppConnectionInfo,
} from "@/lib/orchestrator/client";
import { createClient } from "@/lib/supabase";
import type { Database } from "@/lib/supabase/database.types";
import { ConfirmDialog } from "./ConfirmDialog";
import { useDashboard } from "./DashboardContext";
import { useOrchestrator } from "./OrchestratorContext";
import "./settings/settings.css";

type AutonomyMode = Database["public"]["Enums"]["autonomy_mode"];
type AgentTone = Database["public"]["Enums"]["agent_tone"];
type WaStatus = Database["public"]["Enums"]["wa_status"];

interface ProblemOptionItem {
  id: number;
  code: string;
  label: string;
  sort_order: number;
}

const TIMEZONE_LABELS: Record<string, string> = {
  "Asia/Jakarta": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
};

const WA_STATUS_META: Record<
  WaStatus,
  { label: string; className: string; desc: string }
> = {
  connected: {
    label: "Terhubung",
    className: "status-live",
    desc: "Bot Admin Nova aktif. Chat WA dari nomor ini langsung dikenali sebagai pemilik usaha.",
  },
  pending: {
    label: "Menunggu Aktivasi",
    className: "status-paused",
    desc: "Nomor pemilik sudah dicatat. Klik Hubungkan & Sapa atau kirim tes untuk verifikasi sesi bot.",
  },
  disconnected: {
    label: "Terputus",
    className: "status-building",
    desc: "Akses Command Center lewat Bot WhatsApp sedang dinonaktifkan sementara.",
  },
  error: {
    label: "Gangguan Koneksi",
    className: "status-failed",
    desc: "Terjadi kendala saat menghubungi gateway bot. Coba kirim tes atau hubungkan ulang.",
  },
};

const TONE_OPTIONS: Array<{
  value: AgentTone;
  title: string;
  tag: string;
  desc: string;
  sample: string;
}> = [
  {
    value: "friendly",
    title: "Ramah & Hangat",
    tag: "Rekomendasi",
    desc: "Sopan, empatik, dan mudah dipahami pelanggan maupun pemilik.",
    sample:
      "\"Halo Kak! Transaksi masuk Rp 145.000 hari ini sudah Bima siapkan di draf ya. Mau langsung dicatat ke kas?\"",
  },
  {
    value: "casual",
    title: "Santai & Akrab",
    tag: "Kasual",
    desc: "Gaya ngobrol ringan seperti rekan tim harian di toko.",
    sample:
      "\"Siap Bos! Nota barusan udah masuk draf kas Rp 145rb, tinggal klik setuju biar langsung ke-update.\"",
  },
  {
    value: "formal",
    title: "Profesional & Formal",
    tag: "Baku",
    desc: "Rapi, ringkas, dan terstruktur untuk rekap operasional resmi.",
    sample:
      "\"Selamat sore. Draf pencatatan pemasukan sebesar Rp 145.000 telah disiapkan dan menunggu persetujuan Anda.\"",
  },
];

function normalizePhoneDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  let canonical = digits;
  if (canonical.startsWith("0")) {
    canonical = `62${canonical.slice(1)}`;
  } else if (canonical.startsWith("8")) {
    canonical = `62${canonical}`;
  }
  if (canonical.length < 10 || canonical.length > 15) {
    return null;
  }
  return canonical;
}

function formatTimestampId(iso: string | null | undefined): string {
  if (!iso) return "Belum ada sesi aktif";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Belum ada sesi aktif";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function SettingsContent() {
  const { business, authLoading, showToast, bumpDataSync } = useDashboard();
  const { refreshProblemCodes, setProblemCodes, setWorkHours, catalogAgents } = useOrchestrator();
  const businessId = business?.id ?? null;
  const tzShort = TIMEZONE_LABELS[business?.timezone || "Asia/Jakarta"] || "WIB";

  const [loadedBusinessId, setLoadedBusinessId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Bot WhatsApp Terpusat (F-39 & F-42 dari tim WA)
  const [waConn, setWaConn] = useState<WhatsAppConnectionInfo | null>(null);
  const [waConfigured, setWaConfigured] = useState(true);
  const [akuntanActiveFromSettings, setAkuntanActiveFromSettings] = useState(true);
  const [waPhone, setWaPhone] = useState("");
  const [editingWaPhone, setEditingWaPhone] = useState(false);
  const [waBusy, setWaBusy] = useState<"connect" | "test" | "disconnect" | null>(
    null
  );
  const [waError, setWaError] = useState<string | null>(null);
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [confirmReplaceWaOpen, setConfirmReplaceWaOpen] = useState(false);
  const [pendingWaPhone, setPendingWaPhone] = useState<string | null>(null);

  // F-40: Cara Kerja & Gaya Agen AI
  const [autonomyMode, setAutonomyMode] = useState<AutonomyMode>("ask_first");
  const [agentTone, setAgentTone] = useState<AgentTone>("friendly");
  const [workStart, setWorkStart] = useState("08:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [savedAgentPrefs, setSavedAgentPrefs] = useState<{
    autonomyMode: AutonomyMode;
    agentTone: AgentTone;
    workStart: string;
    workEnd: string;
  }>({
    autonomyMode: "ask_first",
    agentTone: "friendly",
    workStart: "08:00",
    workEnd: "17:00",
  });
  const [savingAgent, setSavingAgent] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  // F-41: Jadwal Laporan Harian
  const [scheduleId, setScheduleId] = useState<string | null>(null);
  const [reportActive, setReportActive] = useState(false);
  const [sendTime, setSendTime] = useState("20:00");
  const [savedSchedule, setSavedSchedule] = useState<{
    reportActive: boolean;
    sendTime: string;
  }>({
    reportActive: false,
    sendTime: "20:00",
  });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [runningDailyReport, setRunningDailyReport] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // F-43: Prioritas Masalah UMKM
  const [problemOptions, setProblemOptions] = useState<ProblemOptionItem[]>([]);
  const [selectedProblemIds, setSelectedProblemIds] = useState<number[]>([]);
  const [otherProblemNote, setOtherProblemNote] = useState("");
  const [savedProblems, setSavedProblems] = useState<{
    ids: number[];
    otherNote: string;
  }>({
    ids: [],
    otherNote: "",
  });
  const [savingProblems, setSavingProblems] = useState(false);
  const [problemsError, setProblemsError] = useState<string | null>(null);

  useEffect(() => {
    if (!businessId) return;
    let active = true;

    async function hydrateSettings() {
      // Prioritaskan endpoint bundel GET /businesses/{id}/settings (1 request)
      try {
        const bundle = await fetchBusinessSettings(businessId!);
        if (!active) return;

        setLoadError(null);
        setWaConfigured(bundle.wa_configured ?? true);
        setAkuntanActiveFromSettings(bundle.akuntan_active ?? true);

        if (bundle.whatsapp_connection) {
          setWaConn(bundle.whatsapp_connection);
          setWaPhone(bundle.whatsapp_connection.phone_number || "");
        } else {
          setWaConn(null);
          setWaPhone("");
        }

        const prefs = bundle.preferences;
        const ws = prefs?.work_start ? prefs.work_start.slice(0, 5) : "08:00";
        const we = prefs?.work_end ? prefs.work_end.slice(0, 5) : "17:00";
        const resolvedAutonomy = prefs?.autonomy_mode || "ask_first";
        const resolvedTone = prefs?.tone || "friendly";
        setAutonomyMode(resolvedAutonomy);
        setAgentTone(resolvedTone);
        setWorkStart(ws);
        setWorkEnd(we);
        setSavedAgentPrefs({
          autonomyMode: resolvedAutonomy,
          agentTone: resolvedTone,
          workStart: ws,
          workEnd: we,
        });
        setWorkHours({ start: ws, end: we });

        if (bundle.report_schedule) {
          const resolvedActive = Boolean(bundle.report_schedule.is_active);
          const resolvedTime = bundle.report_schedule.send_time
            ? String(bundle.report_schedule.send_time).slice(0, 5)
            : "20:00";
          setScheduleId(bundle.report_schedule.id || null);
          setReportActive(resolvedActive);
          setSendTime(resolvedTime);
          setSavedSchedule({
            reportActive: resolvedActive,
            sendTime: resolvedTime,
          });
        } else {
          setScheduleId(null);
          setReportActive(false);
          setSendTime("20:00");
          setSavedSchedule({ reportActive: false, sendTime: "20:00" });
        }

        const safeOptions = bundle.problem_options || [];
        setProblemOptions(safeOptions);
        const safeProblems = bundle.problems || [];
        const safeIds = safeProblems.map((row) => row.problem_id);
        setSelectedProblemIds(safeIds);
        setProblemCodes(safeProblems.map((row) => row.code));
        const matchedOther = safeProblems.find((row) => row.code === "other");
        const safeOtherNote = matchedOther?.note || "";
        setOtherProblemNote(safeOtherNote);
        setSavedProblems({ ids: safeIds, otherNote: safeOtherNote });

        setLoadedBusinessId(businessId);
        return;
      } catch {
        // Fallback ke Supabase langsung bila backend orchestrator sedang offline
      }

      const supabase = createClient();
      try {
        const [
          { data: waRow, error: waErr },
          { data: prefs, error: prefsErr },
          { data: sched, error: schedErr },
          { data: options, error: optsErr },
          { data: bizProblems, error: bizProbErr },
        ] = await Promise.all([
          supabase
            .from("whatsapp_connections")
            .select(
              "business_id, phone_number, provider, status, connected_at, last_checked_at"
            )
            .eq("business_id", businessId!)
            .maybeSingle<WhatsAppConnectionInfo>(),
          supabase
            .from("agent_preferences")
            .select("autonomy_mode, tone, work_start, work_end")
            .eq("business_id", businessId!)
            .maybeSingle<{
              autonomy_mode: AutonomyMode;
              tone: AgentTone;
              work_start: string;
              work_end: string;
            }>(),
          supabase
            .from("report_schedules")
            .select("id, is_active, send_time")
            .eq("business_id", businessId!)
            .limit(1)
            .maybeSingle<{
              id: string;
              is_active: boolean;
              send_time: string;
            }>(),
          supabase
            .from("problem_options")
            .select("id, code, label, sort_order")
            .order("sort_order", { ascending: true })
            .returns<ProblemOptionItem[]>(),
          supabase
            .from("business_problems")
            .select("problem_id, note")
            .eq("business_id", businessId!)
            .returns<Array<{ problem_id: number; note: string | null }>>(),
        ]);

        if (!active) return;

        if (waErr || prefsErr || schedErr || optsErr || bizProbErr) {
          setLoadError(
            "Sebagian data pengaturan belum berhasil dimuat dari server."
          );
        } else {
          setLoadError(null);
        }

        if (waRow) {
          setWaConn(waRow);
          setWaPhone(waRow.phone_number || "");
        } else {
          setWaConn(null);
          setWaPhone("");
        }

        if (prefs) {
          const ws = prefs.work_start ? prefs.work_start.slice(0, 5) : "08:00";
          const we = prefs.work_end ? prefs.work_end.slice(0, 5) : "17:00";
          setAutonomyMode(prefs.autonomy_mode);
          setAgentTone(prefs.tone);
          setWorkStart(ws);
          setWorkEnd(we);
          setSavedAgentPrefs({
            autonomyMode: prefs.autonomy_mode,
            agentTone: prefs.tone,
            workStart: ws,
            workEnd: we,
          });
          setWorkHours({ start: ws, end: we });
        } else {
          setAutonomyMode("ask_first");
          setAgentTone("friendly");
          setWorkStart("08:00");
          setWorkEnd("17:00");
          setSavedAgentPrefs({
            autonomyMode: "ask_first",
            agentTone: "friendly",
            workStart: "08:00",
            workEnd: "17:00",
          });
          setWorkHours({ start: "08:00", end: "17:00" });
        }

        if (sched) {
          const resolvedActive = Boolean(sched.is_active);
          const resolvedTime = sched.send_time ? sched.send_time.slice(0, 5) : "20:00";
          setScheduleId(sched.id);
          setReportActive(resolvedActive);
          setSendTime(resolvedTime);
          setSavedSchedule({
            reportActive: resolvedActive,
            sendTime: resolvedTime,
          });
        } else {
          setScheduleId(null);
          setReportActive(false);
          setSendTime("20:00");
          setSavedSchedule({ reportActive: false, sendTime: "20:00" });
        }

        const safeOptions = options || [];
        setProblemOptions(safeOptions);
        const safeProblems = bizProblems || [];
        const safeIds = safeProblems.map((row) => row.problem_id);
        setSelectedProblemIds(safeIds);
        const optCodeById = new Map(safeOptions.map((o) => [o.id, o.code]));
        setProblemCodes(
          safeProblems
            .map((row) => optCodeById.get(row.problem_id))
            .filter((c): c is string => Boolean(c))
        );
        const otherOpt = safeOptions.find((opt) => opt.code === "other");
        const matchedOther = otherOpt
          ? safeProblems.find((row) => row.problem_id === otherOpt.id)
          : null;
        const safeOtherNote = matchedOther?.note || "";
        setOtherProblemNote(safeOtherNote);
        setSavedProblems({ ids: safeIds, otherNote: safeOtherNote });

        setLoadedBusinessId(businessId);
      } catch {
        if (!active) return;
        setLoadError("Gagal memuat pengaturan usaha. Coba muat ulang halaman.");
        setLoadedBusinessId(businessId);
      }
    }

    void hydrateSettings();
    return () => {
      active = false;
    };
  }, [businessId, setProblemCodes, setWorkHours]);

  const isLoading =
    authLoading || (Boolean(businessId) && loadedBusinessId !== businessId);

  const otherOption = useMemo(
    () => problemOptions.find((opt) => opt.code === "other") || null,
    [problemOptions]
  );
  const isOtherSelected = otherOption
    ? selectedProblemIds.includes(otherOption.id)
    : false;

  const isAgentDirty =
    autonomyMode !== savedAgentPrefs.autonomyMode ||
    agentTone !== savedAgentPrefs.agentTone ||
    workStart !== savedAgentPrefs.workStart ||
    workEnd !== savedAgentPrefs.workEnd;

  const isScheduleDirty =
    reportActive !== savedSchedule.reportActive ||
    sendTime !== savedSchedule.sendTime;

  const isProblemsDirty = useMemo(() => {
    const currentSorted = [...selectedProblemIds].sort((a, b) => a - b);
    const savedSorted = [...savedProblems.ids].sort((a, b) => a - b);
    const idsChanged =
      currentSorted.length !== savedSorted.length ||
      currentSorted.some((id, idx) => id !== savedSorted[idx]);
    const currentNote = isOtherSelected ? otherProblemNote.trim() : "";
    const noteChanged = currentNote !== savedProblems.otherNote.trim();
    return idsChanged || noteChanged;
  }, [isOtherSelected, otherProblemNote, savedProblems, selectedProblemIds]);

  const selectedToneMeta = useMemo(
    () => TONE_OPTIONS.find((item) => item.value === agentTone) || TONE_OPTIONS[0],
    [agentTone]
  );

  const suggestedProfilePhone = useMemo(() => {
    const raw = business?.phone || "";
    const normalized = normalizePhoneDigits(raw);
    if (!normalized) return null;
    const currentNorm = normalizePhoneDigits(waPhone);
    return currentNorm === normalized ? null : { raw, normalized };
  }, [business?.phone, waPhone]);

  const akuntanCatalogAgent = catalogAgents.find((a) => a.code === "akuntan_agent");
  const isAkuntanActive = akuntanCatalogAgent
    ? akuntanCatalogAgent.is_active
    : akuntanActiveFromSettings;

  const waStatus: WaStatus = waConn?.status ?? "disconnected";
  const isWaSimulated =
    !waConfigured && (waStatus === "pending" || waStatus === "connected") && Boolean(waConn?.phone_number);
  const statusMeta = isWaSimulated
    ? {
        label: "Mode Simulasi",
        className: "status-paused",
        desc: "Nomor pemilik dicatat, namun WA_API_TOKEN di server belum diisi sehingga pesan hanya disimulasikan secara lokal.",
      }
    : WA_STATUS_META[waStatus] ?? WA_STATUS_META.disconnected;
  const isWaConnected = waStatus === "connected" && waConfigured && Boolean(waConn?.phone_number);
  const isWaInputLocked = (isWaConnected || isWaSimulated) && !editingWaPhone;

  // --- Handlers: Bot WhatsApp Terpusat ---
  const performConnectWa = async (normalized: string) => {
    if (!businessId || waBusy) return;
    setWaBusy("connect");
    try {
      const res = await connectWhatsAppBot(businessId, normalized);
      setWaConn(res.connection);
      setWaPhone(res.connection.phone_number);
      setWaConfigured(Boolean(res.wa_configured ?? !res.delivery?.simulated));
      setEditingWaPhone(false);
      setConfirmReplaceWaOpen(false);
      setPendingWaPhone(null);
      if (res.delivery?.simulated) {
        showToast(
          "Nomor pemilik aktif tersimpan (mode simulasi lokal: token gateway belum diisi)."
        );
      } else if (res.delivery?.sent) {
        showToast("WhatsApp terhubung! Bot Bima sudah mengirim sapaan ke nomor Anda.");
      } else {
        showToast("Nomor tersimpan, namun pesan sapaan gagal terkirim dari gateway.");
      }
    } catch (err) {
      setWaError(
        err instanceof Error
          ? err.message
          : "Gagal menghubungkan WhatsApp ke backend orchestrator."
      );
    } finally {
      setWaBusy(null);
    }
  };

  const handleConnectWa = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessId || waBusy || isWaInputLocked) return;
    setWaError(null);

    const normalized = normalizePhoneDigits(waPhone);
    if (!normalized) {
      setWaError("Masukkan nomor WhatsApp 10–15 digit (mis. 0812xxx atau 62812xxx).");
      return;
    }

    const currentNormalized = normalizePhoneDigits(waConn?.phone_number || "");
    if (isWaConnected && currentNormalized) {
      if (normalized === currentNormalized) {
        setEditingWaPhone(false);
        showToast("Nomor WhatsApp tersebut sudah terhubung saat ini.");
        return;
      }
      setPendingWaPhone(normalized);
      setConfirmReplaceWaOpen(true);
      return;
    }

    await performConnectWa(normalized);
  };

  const handleTestWa = async () => {
    if (!businessId || waBusy) return;
    setWaError(null);
    setWaBusy("test");
    try {
      const res = await testWhatsAppBot(businessId);
      if (res.delivery?.simulated) {
        showToast("Tes koneksi dicatat (mode simulasi lokal backend).");
      } else if (res.delivery?.sent) {
        showToast(`Pesan tes berhasil dikirim ke ${res.phone_number}.`);
      } else {
        showToast("Gagal mengirim pesan tes melalui gateway WhatsApp.");
      }
    } catch (err) {
      setWaError(err instanceof Error ? err.message : "Gagal mengirim pesan tes.");
    } finally {
      setWaBusy(null);
    }
  };

  const handleDisconnectWa = async () => {
    if (!businessId || waBusy) return;
    setWaError(null);
    setWaBusy("disconnect");
    try {
      const res = await disconnectWhatsAppBot(businessId);
      setWaConn(res.connection);
      setConfirmDisconnectOpen(false);
      showToast("Koneksi Bot WhatsApp telah diputuskan sementara.");
    } catch (err) {
      setWaError(
        err instanceof Error ? err.message : "Gagal memutuskan koneksi WhatsApp."
      );
    } finally {
      setWaBusy(null);
    }
  };

  // --- Handlers: F-40 Cara Kerja & Gaya Agen ---
  const handleSaveAgentPreferences = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessId || savingAgent) return;
    setAgentError(null);

    if (!workStart || !workEnd) {
      setAgentError("Jam mulai dan jam selesai kerja agen wajib diisi.");
      return;
    }
    if (workStart === workEnd) {
      setAgentError("Jam mulai dan jam selesai operasional tidak boleh sama.");
      return;
    }

    setSavingAgent(true);
    try {
      try {
        await updateOrchestratorPreferences(businessId, {
          autonomy_mode: autonomyMode,
          tone: agentTone,
          work_start: workStart,
          work_end: workEnd,
        });
      } catch {
        const supabase = createClient();
        const { error } = await supabase.from("agent_preferences").upsert(
          {
            business_id: businessId,
            autonomy_mode: autonomyMode,
            tone: agentTone,
            work_start: workStart,
            work_end: workEnd,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "business_id" }
        );
        if (error) throw error;
      }

      setSavedAgentPrefs({
        autonomyMode,
        agentTone,
        workStart,
        workEnd,
      });
      setWorkHours({ start: workStart, end: workEnd });
      showToast("Cara kerja & gaya bicara agen AI diperbarui");
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : "Gagal menyimpan preferensi agen."
      );
    } finally {
      setSavingAgent(false);
    }
  };

  // --- Handlers: F-41 Jadwal Laporan Harian ---
  const handleSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessId || savingSchedule) return;
    setScheduleError(null);

    if (!sendTime) {
      setScheduleError("Pilih jam pengiriman ringkasan laporan harian.");
      return;
    }

    setSavingSchedule(true);
    try {
      try {
        await updateReportSchedule(businessId, {
          is_active: reportActive,
          send_time: sendTime,
        });
      } catch {
        const supabase = createClient();
        if (scheduleId) {
          const { error } = await supabase
            .from("report_schedules")
            .update({ is_active: reportActive, send_time: sendTime })
            .eq("id", scheduleId)
            .eq("business_id", businessId);
          if (error) throw error;
        } else {
          const { data, error } = await supabase
            .from("report_schedules")
            .insert({
              business_id: businessId,
              is_active: reportActive,
              send_time: sendTime,
            })
            .select("id")
            .single<{ id: string }>();
          if (error) throw error;
          setScheduleId(data.id);
        }
      }

      setSavedSchedule({ reportActive, sendTime });
      showToast(
        reportActive
          ? `Laporan harian dijadwalkan pukul ${sendTime} ${tzShort}`
          : "Pengiriman laporan harian otomatis dijeda"
      );
    } catch (err) {
      setScheduleError(
        err instanceof Error ? err.message : "Gagal menyimpan jadwal laporan."
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleRunDailyReportNow = async () => {
    if (!businessId || runningDailyReport) return;
    setScheduleError(null);
    setRunningDailyReport(true);
    try {
      const res = await triggerDailyReportRun(businessId);
      bumpDataSync();
      showToast(`Laporan "${res.title}" disimpan ke Arsip`);
    } catch (err) {
      setScheduleError(
        err instanceof Error
          ? err.message
          : "Pastikan backend AI Orchestrator aktif untuk membuat laporan langsung."
      );
    } finally {
      setRunningDailyReport(false);
    }
  };

  // --- Handlers: F-43 Prioritas Masalah UMKM ---
  const handleToggleProblem = (problemId: number) => {
    setProblemsError(null);
    setSelectedProblemIds((prev) =>
      prev.includes(problemId)
        ? prev.filter((id) => id !== problemId)
        : [...prev, problemId]
    );
  };

  const handleSaveProblems = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessId || savingProblems) return;
    setProblemsError(null);

    if (selectedProblemIds.length === 0) {
      setProblemsError("Pilih minimal satu prioritas masalah utama usaha.");
      return;
    }
    if (isOtherSelected && !otherProblemNote.trim()) {
      setProblemsError("Jelaskan masalah lainnya terlebih dahulu pada kolom catatan.");
      return;
    }

    const codeById = new Map(problemOptions.map((opt) => [opt.id, opt.code]));
    const selectedCodes = selectedProblemIds
      .map((id) => codeById.get(id))
      .filter((code): code is string => Boolean(code));

    setSavingProblems(true);
    try {
      try {
        await updateBusinessProblems(
          businessId,
          selectedCodes,
          isOtherSelected ? otherProblemNote.trim() : null
        );
      } catch {
        const supabase = createClient();
        const { error: delErr } = await supabase
          .from("business_problems")
          .delete()
          .eq("business_id", businessId);

        if (delErr) {
          setProblemsError(delErr.message || "Gagal memperbarui daftar masalah.");
          return;
        }

        const rows = selectedProblemIds.map((problemId) => ({
          business_id: businessId,
          problem_id: problemId,
          note:
            otherOption && problemId === otherOption.id
              ? otherProblemNote.trim() || null
              : null,
        }));

        const { error: insErr } = await supabase
          .from("business_problems")
          .insert(rows);

        if (insErr) {
          setProblemsError(insErr.message || "Gagal menyimpan prioritas masalah.");
          return;
        }
      }

      await refreshProblemCodes();
      setProblemCodes(selectedCodes);
      setSavedProblems({
        ids: [...selectedProblemIds],
        otherNote: isOtherSelected ? otherProblemNote.trim() : "",
      });
      showToast("Prioritas masalah UMKM berhasil diperbarui");
    } catch (err) {
      setProblemsError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan prioritas masalah."
      );
    } finally {
      setSavingProblems(false);
    }
  };

  if (isLoading) {
    return (
      <div className="settings-page" aria-busy="true">
        <div className="glass-panel stat-strip settings-stat-strip">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="stat-cell">
              <span className="skeleton-line" style={{ width: "45%", height: 11 }} />
              <span className="skeleton-line" style={{ width: "70%", height: 22 }} />
              <span className="skeleton-line" style={{ width: "55%", height: 11 }} />
            </div>
          ))}
        </div>
        <div className="settings-grid">
          <div className="glass-panel" style={{ padding: "1.3rem" }}>
            <span className="skeleton-line" style={{ width: "42%", height: 16 }} />
            <span className="skeleton-line" style={{ width: "86%", height: 12, marginTop: 12 }} />
            <span className="skeleton-line" style={{ width: "100%", height: 110, marginTop: 18 }} />
          </div>
          <div className="glass-panel" style={{ padding: "1.3rem" }}>
            <span className="skeleton-line" style={{ width: "46%", height: 16 }} />
            <span className="skeleton-line" style={{ width: "80%", height: 12, marginTop: 12 }} />
            <span className="skeleton-line" style={{ width: "100%", height: 110, marginTop: 18 }} />
          </div>
        </div>
      </div>
    );
  }

  if (!businessId) {
    return (
      <div className="glass-panel" style={{ padding: "1.6rem" }}>
        <h2 className="panel-title">Profil Usaha Belum Tersedia</h2>
        <p className="panel-caption" style={{ marginTop: "0.4rem" }}>
          Silakan selesaikan onboarding usaha terlebih dahulu agar pengaturan AI dan WhatsApp dapat disimpan.
        </p>
      </div>
    );
  }

  return (
    <div className="settings-page">
      {loadError ? (
        <div className="settings-error-banner" role="alert">
          {loadError}
        </div>
      ) : null}

      {/* Ringkasan Pengaturan Aktif */}
      <section className="glass-panel stat-strip settings-stat-strip" aria-label="Ringkasan pengaturan aktif">
        <div className="stat-cell">
          <span className="stat-label">Bot WhatsApp</span>
          <div className="stat-value-row">
            <span className="stat-value" style={{ fontSize: "1.35rem" }}>
              {statusMeta.label}
            </span>
          </div>
          <span className="stat-qualifier">
            {waConn?.phone_number ? `Owner · ${waConn.phone_number}` : "Nomor belum ditautkan"}
          </span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Mode Agen AI</span>
          <div className="stat-value-row">
            <span className="stat-value" style={{ fontSize: "1.35rem" }}>
              {autonomyMode === "ask_first" ? "Minta Izin" : "Otomatis"}
            </span>
          </div>
          <span className="stat-qualifier">
            {selectedToneMeta.title} · {workStart}–{workEnd} {tzShort}
          </span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Laporan Harian</span>
          <div className="stat-value-row">
            <span className="stat-value" style={{ fontSize: "1.35rem" }}>
              {reportActive ? `${sendTime} ${tzShort}` : "Nonaktif"}
            </span>
          </div>
          <span className="stat-qualifier">
            {reportActive ? "Otomatis ke Arsip & WA" : "Ringkasan otomatis dijeda"}
          </span>
        </div>
        <div className="stat-cell">
          <span className="stat-label">Fokus Masalah</span>
          <div className="stat-value-row">
            <span className="stat-value" style={{ fontSize: "1.35rem" }}>
              {selectedProblemIds.length} Aktif
            </span>
          </div>
          <span className="stat-qualifier">
            {selectedProblemIds.length === 0
              ? "Belum pilih fokus masalah"
              : "Prioritas konteks AI"}
          </span>
        </div>
      </section>

      <div className="settings-grid">
        {/* F-39 & F-42: Bot WhatsApp Terpusat */}
          <section className="glass-panel settings-card" aria-labelledby="settings-wa-heading">
            <div className="panel-header">
              <div>
                <h2 id="settings-wa-heading" className="panel-title">
                  Bot WhatsApp Terpusat (Akses Pemilik)
                </h2>
                <p className="panel-caption">
                  Tautkan nomor WhatsApp Anda agar Bot Admin Nova mengenali perintah Command Center dari WA.
                </p>
              </div>
              <span className={`status-badge ${statusMeta.className}`}>
                {statusMeta.label}
              </span>
            </div>

            <form className="settings-panel-body" onSubmit={handleConnectWa}>
              {waError ? (
                <div className="settings-error-banner" role="alert">
                  {waError}
                </div>
              ) : null}

              <div className="field">
                <label htmlFor="wa-phone">Nomor WhatsApp Pemilik</label>
                <div className="settings-locked-wrap">
                  <input
                    id="wa-phone"
                    type="tel"
                    inputMode="numeric"
                    readOnly={isWaInputLocked}
                    className={`text-input${isWaInputLocked ? " settings-locked-input" : ""}`}
                    placeholder="Contoh: 0812xxxxxxxx atau 62812xxxxxxxx"
                    value={waPhone}
                    onChange={(e) => {
                      if (isWaInputLocked) return;
                      setWaError(null);
                      setWaPhone(e.target.value.replace(/\D/g, ""));
                    }}
                    maxLength={15}
                  />
                  {isWaInputLocked ? (
                    <span className="settings-locked-icon" title="Terkunci saat terhubung" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                  ) : null}
                </div>
                {isWaInputLocked ? (
                  <span className="settings-field-hint">
                    Nomor dikunci agar tidak berubah tanpa sengaja saat terhubung. Klik <strong>Ubah Nomor</strong> bila ingin mengganti.
                  </span>
                ) : null}
                {!isWaInputLocked && suggestedProfilePhone ? (
                  <div className="settings-quick-chips" style={{ marginTop: "0.35rem" }}>
                    <button
                      type="button"
                      className="settings-quick-chip"
                      onClick={() => setWaPhone(suggestedProfilePhone.normalized)}
                    >
                      + Pakai nomor profil ({suggestedProfilePhone.raw})
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="settings-info-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
                <div>
                  {statusMeta.desc} Satu nomor aktif hanya terhubung ke satu usaha agar routing webhook tetap aman.
                </div>
              </div>

              <div className="settings-meta-row">
                <span>
                  Terhubung sejak: {formatTimestampId(waConn?.connected_at)}
                </span>
                <span>
                  Dicek: {formatTimestampId(waConn?.last_checked_at)}
                </span>
              </div>

              <div className="settings-actions-split">
                <div className="settings-actions-group">
                  {editingWaPhone ? (
                    <button
                      type="button"
                      className="btn btn-glass"
                      disabled={Boolean(waBusy)}
                      onClick={() => {
                        setWaError(null);
                        setWaPhone(waConn?.phone_number || "");
                        setEditingWaPhone(false);
                      }}
                    >
                      Batal
                    </button>
                  ) : waConn && waStatus !== "disconnected" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-glass"
                        disabled={Boolean(waBusy)}
                        onClick={handleTestWa}
                      >
                        {waBusy === "test" ? "Mengirim..." : "Kirim Tes WA"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost"
                        disabled={Boolean(waBusy)}
                        onClick={() => setConfirmDisconnectOpen(true)}
                      >
                        Putuskan
                      </button>
                    </>
                  ) : null}
                </div>

                {isWaInputLocked ? (
                  <button
                    type="button"
                    className="btn btn-glass"
                    disabled={Boolean(waBusy)}
                    onClick={() => {
                      setWaError(null);
                      setEditingWaPhone(true);
                    }}
                  >
                    Ubah Nomor
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={Boolean(waBusy)}
                  >
                    {waBusy === "connect"
                      ? "Menghubungkan..."
                      : editingWaPhone
                        ? "Simpan & Tautkan Baru"
                        : "Hubungkan & Sapa"}
                  </button>
                )}
              </div>
            </form>
          </section>

        {/* F-41: Pengaturan Jadwal Laporan Harian */}
          <section className="glass-panel settings-card" aria-labelledby="settings-schedule-heading">
            <div className="panel-header">
              <div>
                <h2 id="settings-schedule-heading" className="panel-title">
                  Jadwal Laporan Harian
                </h2>
                <p className="panel-caption">
                  Pengiriman otomatis ringkasan kas, stok menipis, dan performa pemasaran.
                </p>
              </div>
              <span className={`status-badge ${reportActive ? "status-live" : "status-paused"}`}>
                {reportActive ? "Jadwal Aktif" : "Dijeda"}
              </span>
            </div>

            <form className="settings-panel-body" onSubmit={handleSaveSchedule}>
              {scheduleError ? (
                <div className="settings-error-banner" role="alert">
                  {scheduleError}
                </div>
              ) : null}

              <div className="settings-switch-row">
                <div className="settings-switch-meta">
                  <span className="settings-switch-title">
                    Kirim Ringkasan Harian Otomatis
                  </span>
                  <span className="settings-switch-sub">
                    Agen Akuntan merangkum omzet, pengeluaran, dan stok kritis ke Arsip & WhatsApp pemilik.
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={reportActive}
                  aria-label="Aktifkan jadwal laporan harian"
                  className="settings-switch"
                  onClick={() => setReportActive((prev) => !prev)}
                >
                  <span className="settings-switch-thumb" />
                </button>
              </div>

              <div className="settings-row-2">
                <div className="field">
                  <label htmlFor="report-send-time">Jam Pengiriman ({tzShort})</label>
                  <input
                    id="report-send-time"
                    type="time"
                    className="text-input"
                    value={sendTime}
                    onChange={(e) => {
                      setScheduleError(null);
                      setSendTime(e.target.value);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="report-timezone">Zona Waktu Usaha</label>
                  <input
                    id="report-timezone"
                    type="text"
                    readOnly
                    className="text-input"
                    value={`${tzShort} (${business?.timezone || "Asia/Jakarta"})`}
                  />
                  <span className="settings-field-hint">
                    Ingin mengubah zona waktu? Buka{" "}
                    <Link href="/dashboard/profile" style={{ color: "var(--emerald-bright)", textDecoration: "underline" }}>
                      halaman Profile
                    </Link>
                    .
                  </span>
                </div>
              </div>

              {!isAkuntanActive ? (
                <div className="settings-error-banner" role="status">
                  Agen Akuntan sedang dinonaktifkan. Aktifkan di{" "}
                  <Link href="/dashboard/katalog-agent" style={{ color: "inherit", textDecoration: "underline", fontWeight: 600 }}>
                    Katalog Agent
                  </Link>{" "}
                  agar laporan harian otomatis & manual dapat berjalan.
                </div>
              ) : null}

              <div className="settings-info-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <div>
                  {reportActive ? (
                    <>
                      Ringkasan harian akan dibuat otomatis setiap hari pukul{" "}
                      <strong style={{ color: "var(--ink-primary)" }}>
                        {sendTime} {tzShort}
                      </strong>{" "}
                      dan tersimpan ke modul Arsip{waStatus === "connected" ? " serta dikirim ke WhatsApp Anda" : ""}.
                    </>
                  ) : (
                    <>
                      Pengiriman otomatis sedang dijeda. Anda tetap bisa menekan &quot;Jalankan Sekarang&quot; untuk membuat ringkasan ke Arsip.
                    </>
                  )}
                </div>
              </div>

              <div className="settings-actions-split">
                <button
                  type="button"
                  className="btn btn-glass"
                  disabled={savingSchedule || runningDailyReport || !isAkuntanActive}
                  onClick={handleRunDailyReportNow}
                >
                  {runningDailyReport ? "Memproses..." : "Jalankan Sekarang"}
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isScheduleDirty || savingSchedule || runningDailyReport}
                >
                  {savingSchedule ? "Menyimpan..." : "Simpan Jadwal"}
                </button>
              </div>
            </form>
          </section>

        {/* F-40: Pengaturan Cara Kerja & Gaya Agen */}
          <section className="glass-panel settings-card settings-card-full" aria-labelledby="settings-agent-heading">
            <div className="panel-header">
              <div>
                <h2 id="settings-agent-heading" className="panel-title">
                  Cara Kerja & Gaya Agen AI
                </h2>
                <p className="panel-caption">
                  Atur tingkat kemandirian, gaya bahasa balasan, dan jam operasional agen.
                </p>
              </div>
              <span className="status-badge status-live">
                {autonomyMode === "ask_first" ? "Mode Izin" : "Mode Otomatis"}
              </span>
            </div>

            <form className="settings-panel-body" onSubmit={handleSaveAgentPreferences}>
              {agentError ? (
                <div className="settings-error-banner" role="alert">
                  {agentError}
                </div>
              ) : null}

              <div className="settings-agent-top">
                <div className="field">
                  <label>Tingkat Kemandirian Agen (Autonomy)</label>
                  <div className="settings-choice-grid" role="group" aria-label="Tingkat kemandirian agen">
                    <button
                      type="button"
                      className="settings-choice-card"
                      aria-pressed={autonomyMode === "ask_first"}
                      onClick={() => setAutonomyMode("ask_first")}
                    >
                      <div className="settings-choice-head">
                        <span className="settings-choice-title">Minta Izin Dulu</span>
                        <span className="settings-choice-tag">Aman</span>
                      </div>
                      <span className="settings-choice-desc">
                        Agen membuat draf kas, stok, atau promo dan menunggu persetujuan Anda sebelum disimpan.
                      </span>
                    </button>

                    <button
                      type="button"
                      className="settings-choice-card"
                      aria-pressed={autonomyMode === "allow_all"}
                      onClick={() => setAutonomyMode("allow_all")}
                    >
                      <div className="settings-choice-head">
                        <span className="settings-choice-title">Jalankan Otomatis</span>
                        <span className="settings-choice-tag">Cepat</span>
                      </div>
                      <span className="settings-choice-desc">
                        Agen mengeksekusi tugas rutin secara langsung tanpa menunggu klik persetujuan.
                      </span>
                    </button>
                  </div>
                </div>

                <div className="settings-workhours-box">
                  <span className="settings-workhours-title">
                    Jam Operasional Kantor AI ({tzShort})
                  </span>
                  <div className="settings-time-pair">
                    <div className="field">
                      <label htmlFor="agent-work-start">Jam Mulai</label>
                      <input
                        id="agent-work-start"
                        type="time"
                        className="text-input"
                        value={workStart}
                        onChange={(e) => {
                          setAgentError(null);
                          setWorkStart(e.target.value);
                        }}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="agent-work-end">Jam Selesai</label>
                      <input
                        id="agent-work-end"
                        type="time"
                        className="text-input"
                        value={workEnd}
                        onChange={(e) => {
                          setAgentError(null);
                          setWorkEnd(e.target.value);
                        }}
                      />
                    </div>
                  </div>
                  <span className="settings-field-hint">
                    Di luar jam ini, balasan tetap sopan atau ditandai untuk tindak lanjut esok hari.
                  </span>
                </div>
              </div>

              <div className="field">
                <label>Gaya Bicara Agen</label>
                <div className="settings-choice-grid cols-3" role="group" aria-label="Gaya bicara agen">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="settings-choice-card"
                      aria-pressed={agentTone === opt.value}
                      onClick={() => setAgentTone(opt.value)}
                    >
                      <div className="settings-choice-head">
                        <span className="settings-choice-title">{opt.title}</span>
                        <span className="settings-choice-tag">{opt.tag}</span>
                      </div>
                      <span className="settings-choice-desc">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="settings-preview-bubble" aria-live="polite">
                <span className="settings-preview-label">
                  Contoh Balasan · Gaya {selectedToneMeta.title}
                </span>
                {selectedToneMeta.sample}
              </div>

              <div className="settings-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isAgentDirty || savingAgent}
                >
                  {savingAgent ? "Menyimpan..." : "Simpan Preferensi Agen"}
                </button>
              </div>
            </form>
          </section>

        {/* F-43: Edit Prioritas Masalah UMKM */}
          <section
            className="glass-panel settings-card settings-card-full"
            aria-labelledby="settings-problems-heading"
          >
            <div className="panel-header">
              <div>
                <h2 id="settings-problems-heading" className="panel-title">
                  Prioritas Masalah UMKM
                </h2>
                <p className="panel-caption">
                  Perbarui kendala utama bisnis Anda pasca-onboarding agar rekomendasi dan prioritas agen AI tetap relevan.
                </p>
              </div>
              <span className="status-badge status-building">
                {selectedProblemIds.length} Dipilih
              </span>
            </div>

            <form className="settings-panel-body" onSubmit={handleSaveProblems}>
              {problemsError ? (
                <div className="settings-error-banner" role="alert">
                  {problemsError}
                </div>
              ) : null}

              <div
                className="settings-problem-grid"
                role="group"
                aria-label="Daftar kendala utama bisnis"
              >
                {problemOptions.map((option) => {
                  const selected = selectedProblemIds.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className="settings-problem-chip"
                      aria-pressed={selected}
                      onClick={() => handleToggleProblem(option.id)}
                    >
                      <span className="settings-problem-check" aria-hidden="true">
                        {selected ? "✓" : ""}
                      </span>
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>

              {isOtherSelected ? (
                <div className="field">
                  <label htmlFor="other-problem-note">
                    Detail Kendala Lainnya (Opsional)
                  </label>
                  <textarea
                    id="other-problem-note"
                    className="settings-textarea"
                    placeholder="Jelaskan kendala spesifik usaha Anda agar tim agen AI dapat menyesuaikan sarannya..."
                    value={otherProblemNote}
                    onChange={(e) => setOtherProblemNote(e.target.value)}
                  />
                </div>
              ) : null}

              <div className="settings-actions-split">
                <span className="settings-field-hint">
                  Perubahan prioritas langsung memperbarui konteks kerja Agen Analis, Akuntan, Gudang, dan Pemasaran.
                </span>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!isProblemsDirty || savingProblems}
                >
                  {savingProblems ? "Menyimpan..." : "Simpan Prioritas Masalah"}
                </button>
              </div>
            </form>
          </section>
      </div>

      {/* Konfirmasi Putuskan Koneksi WhatsApp */}
      <ConfirmDialog
        open={confirmDisconnectOpen}
        title="Putuskan Koneksi Bot WhatsApp?"
        description="Bot Admin Nova akan berhenti memproses perintah WA dari nomor ini hingga Anda menghubungkannya kembali."
        confirmLabel="Putuskan Koneksi"
        cancelLabel="Batal"
        busy={waBusy === "disconnect"}
        onCancel={() => setConfirmDisconnectOpen(false)}
        onConfirm={handleDisconnectWa}
      />

      {/* Konfirmasi Ganti Nomor WhatsApp Aktif */}
      <ConfirmDialog
        open={confirmReplaceWaOpen}
        title="Ganti Nomor WhatsApp Terhubung?"
        description={
          pendingWaPhone
            ? `Nomor aktif (${waConn?.phone_number || "-"}) akan diganti ke ${pendingWaPhone}. Nomor lama tidak lagi memiliki akses Command Center lewat WA.`
            : ""
        }
        confirmLabel="Ya, Ganti Nomor"
        cancelLabel="Batal"
        busy={waBusy === "connect"}
        onCancel={() => {
          setConfirmReplaceWaOpen(false);
          setPendingWaPhone(null);
        }}
        onConfirm={() => {
          if (pendingWaPhone) {
            void performConnectWa(pendingWaPhone);
          }
        }}
      />
    </div>
  );
}
