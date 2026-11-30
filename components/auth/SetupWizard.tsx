"use client";

import { useEffect, useRef, useState } from "react";
import { saveBusinessSetupToDatabase } from "@/lib/supabase/auth-service";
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
}: SetupWizardProps) {
  const [isShown, setIsShown] = useState(false);
  const [step, setStep] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const waInputRef = useRef<HTMLInputElement | null>(null);

  // Step 1: Identitas Usaha
  const [name, setName] = useState("");
  const [nameInvalid, setNameInvalid] = useState(false);
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [address, setAddress] = useState("");
  const [timezone, setTimezone] = useState("Asia/Jakarta");

  // Step 2: Jenis & Template Usaha (Produk / Jasa)
  const [templateCode, setTemplateCode] = useState<BusinessTypeKind | null>(
    null
  );

  // Step 3: Permasalahan UMKM
  const [selectedProblems, setSelectedProblems] = useState<string[]>([]);
  const [otherNote, setOtherNote] = useState("");

  // Step 4: Preferensi AI Agent
  const [autonomy, setAutonomy] = useState<AutonomyMode>("ask_first");
  const [tone, setTone] = useState<AgentTone>("friendly");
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

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (isVisible) {
        setIsShown(true);
        nameInputRef.current?.focus();
      } else {
        setIsShown(false);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [isVisible]);

  const scrollTop = () => {
    if (scrollContainerRef?.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleProblem = (code: string) => {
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
      autonomy_mode: autonomy,
      tone,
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
      await saveBusinessSetupToDatabase(payload);
      setSavedWa(waOverride);
      onNotify("Setup usaha berhasil disimpan.");
      setStep(6);
      scrollTop();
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
    if (step === 6) {
      onNotify("Membuka dashboard...");
      onCompleteToDashboard();
      return;
    }

    if (step === 1) {
      if (!name.trim()) {
        setNameInvalid(true);
        nameInputRef.current?.focus();
        onNotify("Nama usaha wajib diisi.", true);
        return;
      }
      setNameInvalid(false);
      if (phone && (phone.length < 8 || phone.length > 15)) {
        setPhoneInvalid(true);
        phoneInputRef.current?.focus();
        onNotify("Nomor telepon / HP usaha harus 8–15 digit angka.", true);
        return;
      }
      setPhoneInvalid(false);
    }

    if (step === 2 && !templateCode) {
      onNotify("Pilih satu jenis usaha dulu.", true);
      return;
    }

    if (step === 4 && workStart >= workEnd) {
      onNotify("Jam selesai harus setelah jam mulai.", true);
      return;
    }

    if (step === 5) {
      const digits = waNumber.replace(/\D/g, "");
      if (digits.length < 9 || digits.length > 15) {
        setWaInvalid(true);
        waInputRef.current?.focus();
        onNotify(
          "Masukkan nomor WhatsApp yang valid, atau pilih Lewati dulu.",
          true
        );
        return;
      }
      setWaInvalid(false);
      await persistSetup({ provider: waProvider, phone_number: digits });
      return;
    }

    setStep((prev) => prev + 1);
    scrollTop();
  };

  const handleSkipWa = async () => {
    setWaInvalid(false);
    await persistSetup(null);
  };

  const handleBack = () => {
    if (step > 1 && step <= 5) {
      setStep((prev) => prev - 1);
      scrollTop();
    }
  };

  if (!isVisible) return null;

  const isDone = step === 6;
  const tplInfo = templateCode ? TEMPLATE_META[templateCode] : null;
  const autonomyTitle =
    AUTONOMY_OPTIONS.find((a) => a.value === autonomy)?.title || "-";
  const toneTitle = TONE_OPTIONS.find((t) => t.value === tone)?.title || "-";
  const waProviderTitle = savedWa
    ? WA_PROVIDERS.find((p) => p.value === savedWa.provider)?.title
    : null;

  return (
    <div className={`setup-wrap${isShown ? " is-shown" : ""}`}>
      <div className="setup-brand">
        <span className="setup-badge">
          <svg viewBox="0 0 38 26" fill="currentColor">
            <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
            <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
          </svg>
          Nova
        </span>
        <span className="step-count">
          {isDone ? "Selesai" : `Langkah ${step} dari 5`}
        </span>
      </div>

      <div className="stepper" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((idx) => (
          <i
            key={idx}
            className={idx < step ? "done" : idx === step ? "now" : ""}
          />
        ))}
      </div>

      {/* 1. Identitas Usaha (F-06) */}
      {step === 1 && (
        <section className="panel show">
          <h1>Ceritakan tentang usahamu</h1>
          <p className="sub">
            Informasi ini membantu agen AI memahami usahamu. Cukup nama usaha
            yang wajib diisi.
          </p>

          <div className="field">
            <label className="l" htmlFor="setup-biz-name">
              Nama usaha <em>*</em>
            </label>
            <input
              ref={nameInputRef}
              id="setup-biz-name"
              type="text"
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
              Deskripsi singkat usaha <span className="tag">Opsional</span>
            </label>
            <textarea
              id="setup-biz-desc"
              placeholder="Apa yang kamu jual atau layani, siapa pelangganmu? Ini jadi konteks untuk agen AI."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="row">
            <div className="field">
              <label className="l" htmlFor="setup-biz-city">
                Kota / lokasi <span className="tag">Opsional</span>
              </label>
              <input
                id="setup-biz-city"
                type="text"
                placeholder="Contoh: Bandung"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="l" htmlFor="setup-biz-phone">
                Nomor telepon / HP usaha <span className="tag">Opsional</span>
              </label>
              <input
                ref={phoneInputRef}
                id="setup-biz-phone"
                type="tel"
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
              Alamat usaha <span className="tag">Opsional</span>
            </label>
            <input
              id="setup-biz-address"
              type="text"
              placeholder="Jalan, nomor, kecamatan"
              autoComplete="street-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="l" htmlFor="setup-biz-tz">
              Zona waktu
            </label>
            <select
              id="setup-biz-tz"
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
        <section className="panel show">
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
        <section className="panel show">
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
                Ceritakan masalah lainnya
              </label>
              <textarea
                id="setup-other-note"
                placeholder="Tulis kendala yang kamu hadapi..."
                value={otherNote}
                onChange={(e) => setOtherNote(e.target.value)}
              />
            </div>
          )}
        </section>
      )}

      {/* 4. Preferensi AI Agent (F-09, F-10, F-11) */}
      {step === 4 && (
        <section className="panel show">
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
          <div className="row">
            <div className="field">
              <label className="l" htmlFor="setup-work-start">
                Jam mulai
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
                Jam selesai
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
                Jam kirim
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
        <section className="panel show">
          <h1>
            Hubungkan WhatsApp<span className="tag">Opsional</span>
          </h1>
          <p className="sub">
            Agen bisa membalas pelanggan lewat WhatsApp bisnismu. Kamu bisa
            melewati langkah ini dan menghubungkannya nanti.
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
              Nomor WhatsApp bisnis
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

      {/* 6. Rangkuman Setup (F-13) */}
      {step === 6 && (
        <section className="panel show">
          <h1>Nova siap bekerja untukmu</h1>
          <p className="sub">
            Ini rangkuman setup usahamu. Tim agen AI sudah aktif dan siap
            membantu.
          </p>

          <div className="sum">
            <div className="card">
              <h3>Usahamu</h3>
              <p>
                <b>{name.trim() || "-"}</b>
              </p>
              <p style={{ color: "var(--text-2)" }}>
                {tplInfo ? `${tplInfo.title} · ${tplInfo.kindLabel}` : "-"}
                {city.trim() ? ` · ${city.trim()}` : ""}
              </p>
            </div>

            <div className="card">
              <h3>Masalah utama</h3>
              {selectedProblems.length > 0 ? (
                <ul>
                  {selectedProblems.map((code) => {
                    const label =
                      PROBLEMS.find((p) => p.code === code)?.label || code;
                    const text =
                      code === "other" && otherNote.trim()
                        ? `Lainnya: ${otherNote.trim()}`
                        : label;
                    return <li key={code}>{text}</li>;
                  })}
                </ul>
              ) : (
                <p style={{ color: "var(--text-2)" }}>
                  Belum ada yang dipilih.
                </p>
              )}
            </div>

            <div className="card">
              <h3>3 agen AI aktif</h3>
              <div className="agents">
                <div className="agent">
                  <b>Agen Keuangan</b>
                  <span>
                    <i className="dot" />
                    Aktif
                  </span>
                </div>
                <div className="agent">
                  <b>Agen Pemasaran</b>
                  <span>
                    <i className="dot" />
                    Aktif
                  </span>
                </div>
                <div className="agent">
                  <b>Agen Stok</b>
                  <span>
                    <i className="dot" />
                    Aktif
                  </span>
                </div>
              </div>
            </div>

            <div className="card">
              <h3>Pengaturan agen</h3>
              <div className="kv">
                Kemandirian<b>{autonomyTitle}</b>
              </div>
              <div className="kv">
                Gaya bicara<b>{toneTitle}</b>
              </div>
              <div className="kv">
                Jam kerja
                <b>
                  {workStart} – {workEnd}
                </b>
              </div>
              <div className="kv">
                Laporan harian
                <b>{reportActive ? `Aktif, ${sendTime}` : "Tidak aktif"}</b>
              </div>
              <div className="kv">
                WhatsApp
                <b>
                  {waProviderTitle
                    ? `Terhubung (${waProviderTitle})`
                    : "Belum terhubung"}
                </b>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="foot">
        {step > 1 && !isDone && (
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
              Lewati dulu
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
                : isDone
                  ? "Masuk ke dashboard"
                  : step === 5
                    ? "Hubungkan"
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
