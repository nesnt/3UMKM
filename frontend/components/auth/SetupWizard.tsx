"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import { connectWhatsAppBot } from "@/lib/orchestrator/client";
import {
  loadSetupContextAndDraft,
  saveBusinessSetupStepCheckpoint,
  saveBusinessSetupToDatabase,
  type SavedSetupDraft,
} from "@/lib/supabase/auth-service";
import type {
  AgentTone,
  AutonomyMode,
  BusinessTypeKind,
  SetupSubmissionPayload,
  WaProvider,
} from "@/lib/supabase/types";

interface SetupWizardProps {
  isVisible: boolean;
  onCompleteToDashboard: () => void;
  onNotify: (message: string, isError?: boolean) => void;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  onStepChange?: (step: number) => void;
}

const STEP_TOPICS: Record<number, string> = {
  1: "Identitas usaha",
  2: "Jenis usaha",
  3: "Prioritas masalah",
  4: "Cara kerja agen",
  5: "WhatsApp",
};

const DRAFT_KEY_PREFIX = "nova_setup_draft:";
const ACTIVE_SCOPE_KEY = "nova_setup_active_scope";
const draftStorageKey = (scope: string) => `${DRAFT_KEY_PREFIX}${scope}`;

function getInitialScope(): string {
  if (typeof window === "undefined") return "guest";
  try {
    return window.localStorage.getItem(ACTIVE_SCOPE_KEY) || "guest";
  } catch {
    return "guest";
  }
}

function readLocalDraft(scope: string): Partial<SavedSetupDraft> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(draftStorageKey(scope));
    if (!raw) return null;
    return JSON.parse(raw) as Partial<SavedSetupDraft>;
  } catch {
    return null;
  }
}

function writeLocalDraft(scope: string, draft: SavedSetupDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_SCOPE_KEY, scope);
    window.localStorage.setItem(draftStorageKey(scope), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearLocalDraft(scope: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(draftStorageKey(scope));
    window.localStorage.removeItem(draftStorageKey("guest"));
    window.localStorage.removeItem(ACTIVE_SCOPE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const PROBLEMS: { code: string; label: string }[] = [
  { code: "bookkeeping", label: "Pembukuan keuangan berantakan" },
  { code: "stock", label: "Sulit memantau stok" },
  { code: "marketing", label: "Bingung membuat konten promosi" },
  { code: "customer", label: "Sulit membalas pelanggan" },
  { code: "time", label: "Waktu habis untuk tugas rutin" },
  { code: "other", label: "Lainnya" },
];

const AUTONOMY_OPTIONS: {
  value: AutonomyMode;
  title: string;
  desc: string;
}[] = [
  {
    value: "ask_first",
    title: "Tanyakan semua terlebih dahulu",
    desc: "Agent meminta persetujuanmu sebelum menjalankan tugas.",
  },
  {
    value: "allow_all",
    title: "Izinkan semua",
    desc: "Agent langsung bekerja otomatis tanpa menunggu persetujuan.",
  },
];

const TONE_OPTIONS: { value: AgentTone; title: string; desc: string }[] = [
  { value: "friendly", title: "Ramah", desc: "Hangat dan sopan" },
  { value: "casual", title: "Santai", desc: "Akrab dan ringan" },
  { value: "formal", title: "Formal", desc: "Baku dan profesional" },
];

const WA_PROVIDERS: { value: WaProvider; title: string; desc: string }[] = [
  { value: "fonnte", title: "Fonnte", desc: "Lokal, mudah disiapkan" },
  { value: "meta_cloud", title: "Meta Cloud", desc: "API resmi WhatsApp" },
  { value: "twilio", title: "Twilio", desc: "Platform komunikasi global" },
];

const JAVA_CITIES: string[] = [
  "Bandung",
  "Banjar",
  "Bantul",
  "Banyuwangi",
  "Batu",
  "Bekasi",
  "Blitar",
  "Bogor",
  "Cilegon",
  "Cimahi",
  "Cirebon",
  "Depok",
  "Garut",
  "Gresik",
  "Jakarta Barat",
  "Jakarta Pusat",
  "Jakarta Selatan",
  "Jakarta Timur",
  "Jakarta Utara",
  "Jember",
  "Karawang",
  "Kediri",
  "Kudus",
  "Madiun",
  "Magelang",
  "Malang",
  "Mojokerto",
  "Pasuruan",
  "Pekalongan",
  "Probolinggo",
  "Purwakarta",
  "Purwokerto",
  "Salatiga",
  "Semarang",
  "Serang",
  "Sidoarjo",
  "Sleman",
  "Sukabumi",
  "Surabaya",
  "Surakarta (Solo)",
  "Tangerang",
  "Tangerang Selatan",
  "Tasikmalaya",
  "Tegal",
  "Yogyakarta",
];

const TEMPLATE_META: Record<
  BusinessTypeKind,
  { title: string; kindLabel: string; desc: string }
> = {
  goods: {
    title: "Produk",
    kindLabel: "Barang",
    desc: "Usaha jual beli barang atau produk fisik (toko, kuliner, retail, dll.)",
  },
  service: {
    title: "Jasa",
    kindLabel: "Jasa",
    desc: "Usaha layanan seperti salon, bengkel, laundry, dan sejenisnya",
  },
};

function CheckIcon() {
  return (
    <span className="ck" aria-hidden="true">
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12l5 5 9-10" />
      </svg>
    </span>
  );
}

export function SetupWizard({
  isVisible,
  onCompleteToDashboard,
  onNotify,
  scrollContainerRef,
  onStepChange,
}: SetupWizardProps) {
  const [isShown, setIsShown] = useState(false);
  const [step, setStep] = useState<number>(1);
  const [dir, setDir] = useState<1 | -1>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [editModeActive, setEditModeActive] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const descInputRef = useRef<HTMLTextAreaElement | null>(null);
  const citySelectRef = useRef<HTMLButtonElement | null>(null);
  const cityWrapRef = useRef<HTMLDivElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const otherNoteRef = useRef<HTMLTextAreaElement | null>(null);
  const waInputRef = useRef<HTMLInputElement | null>(null);
  const swipeRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Step 1: Identitas Usaha
  const [name, setName] = useState("");
  const [nameInvalid, setNameInvalid] = useState(false);
  const [description, setDescription] = useState("");
  const [descInvalid, setDescInvalid] = useState(false);
  const [city, setCity] = useState("");
  const [cityInvalid, setCityInvalid] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [address, setAddress] = useState("");
  const [addressInvalid, setAddressInvalid] = useState(false);
  const [timezone, setTimezone] = useState("Asia/Jakarta");

  // Step 2: Jenis & Template Usaha (Produk / Jasa)
  const [templateCode, setTemplateCode] = useState<BusinessTypeKind | null>(
    null
  );

  // Step 3: Permasalahan UMKM
  const [selectedProblems, setSelectedProblems] = useState<string[]>([]);
  const [otherNote, setOtherNote] = useState("");
  const [otherInvalid, setOtherInvalid] = useState(false);

  // Step 4: Preferensi AI Agent
  const [autonomy, setAutonomy] = useState<AutonomyMode | null>(null);
  const [tone, setTone] = useState<AgentTone | null>(null);
  const [workStart, setWorkStart] = useState("08:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [reportActive, setReportActive] = useState(false);
  const [sendTime, setSendTime] = useState("18:00");

  // Step 5: WhatsApp
  const [waProvider, setWaProvider] = useState<WaProvider>("fonnte");
  const [waNumber, setWaNumber] = useState("");
  const [waInvalid, setWaInvalid] = useState(false);
  const [savedWa, setSavedWa] = useState<{
    provider: WaProvider;
    phone_number: string;
  } | null>(null);

  const draftScopeRef = useRef<string>("guest");
  const draftHydratedRef = useRef<boolean>(false);

  const applyDraft = useCallback((d: Partial<SavedSetupDraft>) => {
    if (typeof d.name === "string") setName(d.name);
    if (typeof d.description === "string") setDescription(d.description);
    if (typeof d.city === "string") setCity(d.city);
    if (typeof d.phone === "string") setPhone(d.phone);
    if (typeof d.address === "string") setAddress(d.address);
    if (typeof d.timezone === "string" && d.timezone) setTimezone(d.timezone);
    if (d.templateCode === "goods" || d.templateCode === "service") {
      setTemplateCode(d.templateCode);
    }
    if (Array.isArray(d.selectedProblems)) {
      setSelectedProblems(d.selectedProblems);
    }
    if (typeof d.otherNote === "string") setOtherNote(d.otherNote);
    if (d.autonomy === "ask_first" || d.autonomy === "allow_all") {
      setAutonomy(d.autonomy);
    }
    if (d.tone === "friendly" || d.tone === "casual" || d.tone === "formal") {
      setTone(d.tone);
    }
    if (typeof d.workStart === "string" && d.workStart) setWorkStart(d.workStart);
    if (typeof d.workEnd === "string" && d.workEnd) setWorkEnd(d.workEnd);
    if (typeof d.reportActive === "boolean") setReportActive(d.reportActive);
    if (typeof d.sendTime === "string" && d.sendTime) setSendTime(d.sendTime);
    if (
      d.waProvider === "fonnte" ||
      d.waProvider === "meta_cloud" ||
      d.waProvider === "twilio"
    ) {
      setWaProvider(d.waProvider);
    }
    if (typeof d.waNumber === "string") setWaNumber(d.waNumber);
    if (d.savedWa !== undefined) setSavedWa(d.savedWa);
    if (typeof d.step === "number" && d.step >= 1 && d.step <= 5) {
      setStep(d.step);
    }
  }, []);

  // Hydrate saved draft (instant guest check + user-scoped localStorage / Supabase fallback)
  useEffect(() => {
    if (!isVisible) {
      Promise.resolve(false).then((val) => setIsShown(val));
      return;
    }

    let cancelled = false;
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;
    const isEditMode = params?.get("edit") === "1";
    Promise.resolve(isEditMode).then((flag) => {
      if (!cancelled) setEditModeActive(flag);
    });

    const initialScope = getInitialScope();
    draftScopeRef.current = initialScope;
    const instantDraft = !isEditMode ? readLocalDraft(initialScope) : null;
    if (instantDraft) {
      Promise.resolve(instantDraft).then((draftVal) => {
        if (!cancelled) applyDraft(draftVal);
      });
    }

    const revealFrame = requestAnimationFrame(() => {
      if (!cancelled) {
        setIsShown(true);
      }
    });

    void loadSetupContextAndDraft(isEditMode).then(({ userId, dbDraft }) => {
      if (cancelled) return;
      const scope = userId || "guest";
      draftScopeRef.current = scope;
      try {
        window.localStorage.setItem(ACTIVE_SCOPE_KEY, scope);
      } catch {
        // Ignore storage errors
      }

      const userLocalDraft = !isEditMode && userId ? readLocalDraft(userId) : null;
      const guestDraft = !isEditMode ? readLocalDraft("guest") : null;
      const chosenDraft = isEditMode
        ? dbDraft
        : userLocalDraft || dbDraft || guestDraft;
      if (chosenDraft) {
        applyDraft(chosenDraft);
      } else if (initialScope !== scope) {
        // Switched to a fresh account with no draft: reset back to Step 1
        applyDraft({
          step: 1,
          name: "",
          description: "",
          city: "",
          phone: "",
          address: "",
          timezone: "Asia/Jakarta",
          templateCode: null,
          selectedProblems: [],
          otherNote: "",
          autonomy: null,
          tone: null,
          workStart: "08:00",
          workEnd: "17:00",
          reportActive: false,
          sendTime: "18:00",
          waProvider: "fonnte",
          waNumber: "",
          savedWa: null,
        });
      }
      draftHydratedRef.current = true;
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(revealFrame);
    };
  }, [isVisible, applyDraft]);

  const getSnapshot = useCallback(
    (overrideStep?: number): SavedSetupDraft => ({
      step: overrideStep ?? step,
      name,
      description,
      city,
      phone,
      address,
      timezone,
      templateCode,
      selectedProblems,
      otherNote,
      autonomy,
      tone,
      workStart,
      workEnd,
      reportActive,
      sendTime,
      waProvider,
      waNumber,
      savedWa,
    }),
    [
      step,
      name,
      description,
      city,
      phone,
      address,
      timezone,
      templateCode,
      selectedProblems,
      otherNote,
      autonomy,
      tone,
      workStart,
      workEnd,
      reportActive,
      sendTime,
      waProvider,
      waNumber,
      savedWa,
    ]
  );

  // Auto-save every field & step change immediately to localStorage
  useEffect(() => {
    if (!isVisible || !draftHydratedRef.current) return;
    writeLocalDraft(draftScopeRef.current, getSnapshot());
  }, [isVisible, getSnapshot]);

  useEffect(() => {
    onStepChange?.(step);
  }, [step, onStepChange]);

  useEffect(() => {
    if (!cityOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (cityWrapRef.current && !cityWrapRef.current.contains(e.target as Node)) {
        setCityOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCityOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cityOpen]);

  const scrollTop = () => {
    if (scrollContainerRef?.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleProblem = (code: string) => {
    if (code === "other") {
      setOtherInvalid(false);
    }
    setSelectedProblems((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const buildPayload = (
    waOverride: { provider: WaProvider; phone_number: string } | null
  ): SetupSubmissionPayload => ({
    business: {
      name: name.trim(),
      description: description.trim() || null,
      city: city.trim() || null,
      address: address.trim() || null,
      phone: phone.trim() || null,
      timezone,
      templateCode: templateCode || "goods",
    },
    problems: selectedProblems.map((code) => ({
      code,
      note: code === "other" ? otherNote.trim() || null : null,
    })),
    preferences: {
      autonomy_mode: autonomy || "ask_first",
      tone: tone || "friendly",
      work_start: workStart,
      work_end: workEnd,
    },
    reportSchedule: {
      is_active: reportActive,
      send_time: reportActive ? sendTime : null,
    },
    whatsapp: waOverride,
  });

  const persistSetup = async (
    waOverride: { provider: WaProvider; phone_number: string } | null
  ) => {
    setIsSaving(true);
    try {
      const payload = buildPayload(waOverride);
      const setupRes = await saveBusinessSetupToDatabase(payload);
      let waFailed = false;
      if (waOverride?.phone_number && setupRes?.businessId) {
        try {
          await connectWhatsAppBot(
            setupRes.businessId,
            waOverride.phone_number,
            waOverride.provider
          );
        } catch {
          waFailed = true;
        }
      }
      setSavedWa(waOverride);
      clearLocalDraft(draftScopeRef.current);
      onNotify(
        waFailed
          ? "Setup selesai. WhatsApp belum terhubung, Anda bisa menyambungkannya di Pengaturan."
          : "Setup selesai! Membuka dashboard..."
      );
      onCompleteToDashboard();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menyimpan setup ke database.";
      onNotify(msg, true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      if (!name.trim()) {
        setNameInvalid(true);
        nameInputRef.current?.focus();
        onNotify("Nama usaha wajib diisi.", true);
        return;
      }
      setNameInvalid(false);

      if (!description.trim()) {
        setDescInvalid(true);
        descInputRef.current?.focus();
        onNotify("Deskripsi singkat usaha wajib diisi.", true);
        return;
      }
      setDescInvalid(false);

      if (!city.trim()) {
        setCityInvalid(true);
        citySelectRef.current?.focus();
        onNotify("Kota / lokasi usaha wajib dipilih.", true);
        return;
      }
      setCityInvalid(false);

      if (!phone.trim() || phone.length < 8 || phone.length > 15) {
        setPhoneInvalid(true);
        phoneInputRef.current?.focus();
        onNotify("Nomor telepon / HP usaha wajib diisi (8–15 digit angka).", true);
        return;
      }
      setPhoneInvalid(false);

      if (!address.trim()) {
        setAddressInvalid(true);
        addressInputRef.current?.focus();
        onNotify("Alamat usaha wajib diisi.", true);
        return;
      }
      setAddressInvalid(false);
    }

    if (step === 2 && !templateCode) {
      onNotify("Pilih satu jenis usaha dulu.", true);
      return;
    }

    if (step === 3) {
      if (selectedProblems.length === 0) {
        onNotify(
          "Pilih minimal satu masalah yang paling merepotkan dulu.",
          true
        );
        return;
      }
      if (selectedProblems.includes("other")) {
        if (!otherNote.trim()) {
          setOtherInvalid(true);
          otherNoteRef.current?.focus();
          onNotify("Ceritakan masalah lainnya terlebih dahulu.", true);
          return;
        }
        setOtherInvalid(false);
      }
    }

    if (step === 4) {
      if (!autonomy) {
        onNotify("Pilih satu tingkat kemandirian agen terlebih dahulu.", true);
        return;
      }
      if (!tone) {
        onNotify("Pilih satu gaya bicara agen terlebih dahulu.", true);
        return;
      }
      if (workStart >= workEnd) {
        onNotify("Jam selesai harus setelah jam mulai.", true);
        return;
      }
    }

    if (step === 5) {
      const digits = waNumber.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 15) {
        setWaInvalid(true);
        waInputRef.current?.focus();
        onNotify(
          "Masukkan nomor WhatsApp 10–15 digit yang valid, atau pilih Lewati dulu.",
          true
        );
        return;
      }
      setWaInvalid(false);
      await persistSetup({ provider: waProvider, phone_number: digits });
      return;
    }

    const currentStep = step;
    const nextStep = currentStep + 1;
    const nextSnapshot = getSnapshot(nextStep);
    writeLocalDraft(draftScopeRef.current, nextSnapshot);
    void saveBusinessSetupStepCheckpoint(currentStep, nextSnapshot);

    setDir(1);
    setStep(nextStep);
    scrollTop();
  };

  const handleSkipWa = async () => {
    setWaInvalid(false);
    await persistSetup(null);
  };

  const handleBack = () => {
    if (step > 1 && step <= 5 && !isSaving) {
      setDir(-1);
      setStep((prev) => prev - 1);
      scrollTop();
    }
  };

  const handleJumpToStep = (target: number) => {
    if (target >= 1 && target < step && !isSaving) {
      setDir(-1);
      setStep(target);
      scrollTop();
    }
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (window.innerWidth > 680 || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, button")) return;
    swipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      active: true,
    };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = swipeRef.current;
    if (!start.active || window.innerWidth > 680) return;
    swipeRef.current.active = false;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (dx > 64 && dx > Math.abs(dy) * 1.5 && step > 1 && step <= 5 && !isSaving) {
      handleBack();
    }
  };

  if (!isVisible) return null;

  const panelClass = `panel show${dir < 0 ? " from-prev" : ""}`;

  return (
    <div
      className={`setup-wrap${isShown ? " is-shown" : ""}${step === 5 ? " has-skip" : ""}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <header className="top-chrome">
        <div className="setup-brand">
          <span className="setup-badge">
            <svg viewBox="0 0 38 26" fill="currentColor" aria-hidden="true">
              <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
              <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
            </svg>
            Nova
          </span>
          <div className="step-meta">
            <span className="step-topic">
              {STEP_TOPICS[step] || "Setup"}
            </span>
            <span className="step-sep" aria-hidden="true">
              ·
            </span>
            <span className="step-count">{step} / 5</span>
          </div>
        </div>

        <div
          className="stepper"
          role="group"
          aria-label="Progres setup usaha"
        >
          {[1, 2, 3, 4, 5].map((idx) => {
            const canGoBack = idx < step && !isSaving;
            return (
              <button
                key={idx}
                type="button"
                className={idx < step ? "done" : idx === step ? "now" : ""}
                disabled={!canGoBack}
                aria-label={`Langkah ${idx}: ${STEP_TOPICS[idx]}`}
                onClick={() => handleJumpToStep(idx)}
              />
            );
          })}
        </div>
      </header>

      {/* 1. Identitas Usaha (F-06) */}
      {step === 1 && (
        <section key="step-1" className={panelClass}>
          <h1>Ceritakan tentang usahamu</h1>
          <p className="sub">
            Informasi ini membantu agen AI memahami usahamu. Lengkapi semua
            kolom berikut untuk melanjutkan.
          </p>

          <div className="field">
            <label className="l" htmlFor="setup-biz-name">
              <span>
                Nama usaha <em>*</em>
              </span>
            </label>
            <input
              ref={nameInputRef}
              id="setup-biz-name"
              type="text"
              required
              className={nameInvalid ? "invalid" : ""}
              placeholder="Contoh: Warung Bu Sari"
              autoComplete="organization"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (e.target.value.trim()) setNameInvalid(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleNext();
                }
              }}
            />
          </div>

          <div className="field">
            <label className="l" htmlFor="setup-biz-desc">
              <span>
                Deskripsi singkat usaha <em>*</em>
              </span>
            </label>
            <textarea
              ref={descInputRef}
              id="setup-biz-desc"
              required
              className={descInvalid ? "invalid" : ""}
              placeholder="Apa yang kamu jual atau layani, siapa pelangganmu? Ini jadi konteks untuk agen AI."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (e.target.value.trim()) setDescInvalid(false);
              }}
            />
          </div>

          <div className="row">
            <div className="field">
              <label className="l" htmlFor="setup-biz-city">
                <span>
                  Kota / lokasi <em>*</em>
                </span>
              </label>
              <div className="city-select-wrap" ref={cityWrapRef}>
                <button
                  ref={citySelectRef}
                  id="setup-biz-city"
                  type="button"
                  className={`city-select-trigger${cityInvalid ? " invalid" : ""}${!city ? " is-placeholder" : ""}`}
                  aria-haspopup="listbox"
                  aria-expanded={cityOpen}
                  onClick={() => {
                    setCityOpen((prev) => !prev);
                    setCityQuery("");
                  }}
                >
                  <span>{city || "Pilih Kota"}</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M5.5 7.75L10 12.25L14.5 7.75"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {cityOpen && (
                  <div className="city-select-menu" role="listbox" aria-label="Pilih Kota">
                    <div className="city-select-search">
                      <input
                        type="text"
                        aria-label="Cari kota"
                        placeholder="Cari kota di Pulau Jawa..."
                        value={cityQuery}
                        autoFocus
                        onChange={(e) => setCityQuery(e.target.value)}
                      />
                    </div>
                    <div className="city-select-options">
                      {(city && !JAVA_CITIES.includes(city)
                        ? [city, ...JAVA_CITIES]
                        : JAVA_CITIES
                      )
                        .filter((c) =>
                          c.toLowerCase().includes(cityQuery.trim().toLowerCase())
                        )
                        .map((cityName) => (
                          <button
                            key={cityName}
                            type="button"
                            role="option"
                            aria-selected={city === cityName}
                            className={`city-select-option${city === cityName ? " is-selected" : ""}`}
                            onClick={() => {
                              setCity(cityName);
                              setCityInvalid(false);
                              setCityOpen(false);
                            }}
                          >
                            {cityName}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="field">
              <label className="l" htmlFor="setup-biz-phone">
                <span>
                  Nomor telepon / HP usaha <em>*</em>
                </span>
              </label>
              <input
                ref={phoneInputRef}
                id="setup-biz-phone"
                type="tel"
                required
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={15}
                className={phoneInvalid ? "invalid" : ""}
                placeholder="08xxxxxxxxxx"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ""));
                  setPhoneInvalid(false);
                }}
              />
            </div>
          </div>

          <div className="field">
            <label className="l" htmlFor="setup-biz-address">
              <span>
                Alamat usaha <em>*</em>
              </span>
            </label>
            <input
              ref={addressInputRef}
              id="setup-biz-address"
              type="text"
              required
              className={addressInvalid ? "invalid" : ""}
              placeholder="Jalan, nomor, kecamatan"
              autoComplete="street-address"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                if (e.target.value.trim()) setAddressInvalid(false);
              }}
            />
          </div>

          <div className="field">
            <label className="l" htmlFor="setup-biz-tz">
              <span>
                Zona waktu <em>*</em>
              </span>
            </label>
            <select
              id="setup-biz-tz"
              required
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              <option value="Asia/Jakarta">WIB — Asia/Jakarta</option>
              <option value="Asia/Makassar">WITA — Asia/Makassar</option>
              <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
            </select>
          </div>
        </section>
      )}

      {/* 2. Jenis & Template Usaha (F-07): Produk & Jasa */}
      {step === 2 && (
        <section key="step-2" className={panelClass}>
          <h1>Usahamu bergerak di bidang apa?</h1>
          <p className="sub">
            Pilih satu jenis usaha. Nova akan menyesuaikan agen dan saran awal
            dengan usahamu.
          </p>

          <div className="opts tpl">
            <label
              className={`opt${templateCode === "goods" ? " is-checked" : ""}`}
            >
              <input
                type="radio"
                name="tpl"
                value="goods"
                checked={templateCode === "goods"}
                onChange={() => setTemplateCode("goods")}
              />
              <span className="ic">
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
              </span>
              <span>
                <b>{TEMPLATE_META.goods.title}</b>
                <span className="d">{TEMPLATE_META.goods.desc}</span>
              </span>
              <CheckIcon />
            </label>

            <label
              className={`opt${templateCode === "service" ? " is-checked" : ""}`}
            >
              <input
                type="radio"
                name="tpl"
                value="service"
                checked={templateCode === "service"}
                onChange={() => setTemplateCode("service")}
              />
              <span className="ic">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14.7 6.3a4 4 0 005 5L21 13l-8 8-4-4 8-8zM3 21l4-4M5 5l4 4" />
                </svg>
              </span>
              <span>
                <b>{TEMPLATE_META.service.title}</b>
                <span className="d">{TEMPLATE_META.service.desc}</span>
              </span>
              <CheckIcon />
            </label>
          </div>
        </section>
      )}

      {/* 3. Permasalahan UMKM (F-08) */}
      {step === 3 && (
        <section key="step-3" className={panelClass}>
          <h1>Apa yang paling merepotkan?</h1>
          <p className="sub">
            Boleh pilih lebih dari satu. Jawabanmu menentukan prioritas kerja
            tim agen AI.
          </p>

          <div className="opts c2 multi">
            {PROBLEMS.map((p) => {
              const checked = selectedProblems.includes(p.code);
              return (
                <label
                  key={p.code}
                  className={`opt${checked ? " is-checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    name="prob"
                    value={p.code}
                    checked={checked}
                    onChange={() => toggleProblem(p.code)}
                  />
                  <span>
                    <b style={{ margin: 0 }}>{p.label}</b>
                  </span>
                  <CheckIcon />
                </label>
              );
            })}
          </div>

          {selectedProblems.includes("other") && (
            <div className="reveal">
              <label className="l" htmlFor="setup-other-note">
                <span>
                  Ceritakan masalah lainnya <em>*</em>
                </span>
              </label>
              <textarea
                ref={otherNoteRef}
                id="setup-other-note"
                className={otherInvalid ? "invalid" : ""}
                placeholder="Tulis kendala yang kamu hadapi..."
                value={otherNote}
                required
                onChange={(e) => {
                  setOtherNote(e.target.value);
                  if (e.target.value.trim()) setOtherInvalid(false);
                }}
              />
            </div>
          )}
        </section>
      )}

      {/* 4. Preferensi AI Agent (F-09, F-10, F-11) */}
      {step === 4 && (
        <section key="step-4" className={panelClass}>
          <h1>Atur cara kerja agenmu</h1>
          <p className="sub">Semua bisa diubah kapan saja dari pengaturan.</p>

          <div className="sec">Tingkat kemandirian</div>
          <div className="opts c2">
            {AUTONOMY_OPTIONS.map((a) => (
              <label
                key={a.value}
                className={`opt${autonomy === a.value ? " is-checked" : ""}`}
              >
                <input
                  type="radio"
                  name="auto"
                  value={a.value}
                  checked={autonomy === a.value}
                  onChange={() => setAutonomy(a.value)}
                />
                <span>
                  <b>{a.title}</b>
                  <span className="d">{a.desc}</span>
                </span>
                <CheckIcon />
              </label>
            ))}
          </div>

          <div className="sec">Gaya bicara agen</div>
          <div className="opts c3">
            {TONE_OPTIONS.map((t) => (
              <label
                key={t.value}
                className={`opt${tone === t.value ? " is-checked" : ""}`}
              >
                <input
                  type="radio"
                  name="tone"
                  value={t.value}
                  checked={tone === t.value}
                  onChange={() => setTone(t.value)}
                />
                <span>
                  <b>{t.title}</b>
                  <span className="d">{t.desc}</span>
                </span>
                <CheckIcon />
              </label>
            ))}
          </div>

          <div className="sec">Jam kerja kantor</div>
          <div className="row time-row">
            <div className="field">
              <label className="l" htmlFor="setup-work-start">
                <span>Jam mulai</span>
              </label>
              <input
                id="setup-work-start"
                type="time"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="l" htmlFor="setup-work-end">
                <span>Jam selesai</span>
              </label>
              <input
                id="setup-work-end"
                type="time"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
              />
            </div>
          </div>

          <div className="sec">
            Laporan harian <span className="tag">Opsional</span>
          </div>
          <div className="sw">
            <div>
              <b>Kirim laporan harian</b>
              <span>
                Ringkasan keuangan, stok, dan pemasaran setiap hari.
              </span>
            </div>
            <label className="tg">
              <input
                type="checkbox"
                aria-label="Aktifkan laporan harian"
                checked={reportActive}
                onChange={(e) => setReportActive(e.target.checked)}
              />
              <i />
            </label>
          </div>

          {reportActive && (
            <div className="reveal">
              <label className="l" htmlFor="setup-send-time">
                <span>Jam kirim</span>
              </label>
              <input
                id="setup-send-time"
                type="time"
                value={sendTime}
                onChange={(e) => setSendTime(e.target.value)}
              />
            </div>
          )}
        </section>
      )}

      {/* 5. WhatsApp (F-12) */}
      {step === 5 && (
        <section key="step-5" className={panelClass}>
          <h1>
            Hubungkan WhatsApp<span className="tag">Opsional</span>
          </h1>
          <p className="sub">
            Masukkan nomor WhatsApp pribadi/pemilik agar Bot Admin Nova langsung
            menyapa duluan. Kamu bisa melewati langkah ini dan menghubungkannya
            nanti di Pengaturan.
          </p>

          <div className="sec">Provider</div>
          <div className="opts c3">
            {WA_PROVIDERS.map((p) => (
              <label
                key={p.value}
                className={`opt${waProvider === p.value ? " is-checked" : ""}`}
              >
                <input
                  type="radio"
                  name="prov"
                  value={p.value}
                  checked={waProvider === p.value}
                  onChange={() => setWaProvider(p.value)}
                />
                <span>
                  <b>{p.title}</b>
                  <span className="d">{p.desc}</span>
                </span>
                <CheckIcon />
              </label>
            ))}
          </div>

          <div className="field" style={{ marginTop: 18 }}>
            <label className="l" htmlFor="setup-wa-number">
              <span>Nomor WhatsApp pemilik / pribadi</span>
            </label>
            <input
              ref={waInputRef}
              id="setup-wa-number"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={15}
              className={waInvalid ? "invalid" : ""}
              placeholder="628xxxxxxxxxx"
              value={waNumber}
              onChange={(e) => {
                setWaNumber(e.target.value.replace(/\D/g, ""));
                setWaInvalid(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleNext();
                }
              }}
            />
            <p className="hint">Gunakan format internasional tanpa tanda plus.</p>
          </div>
        </section>
      )}

      <div className="foot">
        {step === 1 && editModeActive && (
          <button
            type="button"
            className="btn-ghost"
            onClick={onCompleteToDashboard}
            disabled={isSaving}
          >
            Kembali ke Dashboard
          </button>
        )}

        {step > 1 && (
          <button
            type="button"
            className="btn-ghost"
            onClick={handleBack}
            disabled={isSaving}
          >
            <svg className="arrow" viewBox="0 0 20 20" fill="none">
              <path
                d="M16.25 10H3.75M3.75 10L8.75 5M3.75 10L8.75 15"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Kembali
          </button>
        )}

        <div className="right">
          {step === 5 && (
            <button
              type="button"
              className="skip"
              onClick={() => void handleSkipWa()}
              disabled={isSaving}
            >
              Lewati dulu, hubungkan nanti
            </button>
          )}

          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleNext()}
            disabled={isSaving}
          >
            <span>
              {isSaving
                ? "Menyimpan..."
                : step === 5
                  ? "Hubungkan & Masuk"
                  : "Lanjut"}
            </span>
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
        </div>
      </div>
    </div>
  );
}
