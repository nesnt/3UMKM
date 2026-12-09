"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "@/components/dashboard/DashboardContext";
import { useOrchestrator } from "@/components/dashboard/OrchestratorContext";
import type { ClarificationFormPayload } from "@/lib/orchestrator/types";
import { agentCodeToOfficeKey, type Visual3DState } from "@/lib/orchestrator";
import {
  AGEN,
  KANTOR,
  LAPORAN,
  PEMIMPIN_AGEN,
  type Agen,
  type Laporan,
} from "./config";
import { cariGaya, type GayaId } from "./gaya/daftar";
import {
  IDLE_LABEL,
  idleAt,
  isNight,
  isoDay,
  lapseAt,
  missionBoard,
  officeDesks,
  params as readParams,
  timePhase,
  type DeskState,
  type IdleSpot,
  type TimePhase,
} from "./office";
import "./office.css";

const OfficeScene = dynamic(() => import("./OfficeScene"), {
  ssr: false,
  loading: () => <div className="ko-loading">Menyiapkan kantor 3D…</div>,
});

const HARI = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];
const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const hm = (d: Date) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

const PHASE_LABEL: Record<TimePhase, string> = {
  pagi: "🌅 Pagi",
  siang: "☀️ Siang",
  sore: "🌇 Sore",
  malam: "🌙 Malam",
};

const TIME_PRESETS = [
  { label: "Live", value: null },
  { label: "🌅 Pagi", value: "08:15" },
  { label: "☕ Istirahat", value: "12:15" },
  { label: "🌇 Sore", value: "15:50" },
  { label: "🌙 Malam", value: "22:00" },
] as const;

const SLEEP_SPOT_LABELS = [
  "tidur pulas di Sofa Utara Hub",
  "tidur pulas di Sofa Selatan Hub",
  "tidur bersender bareng di Bean Bag",
  "tidur jadi sandaran teman di Bean Bag",
  "tidur bersender bareng di Bean Bag",
  "tidur di matras lantai Hub",
  "tidur meringkuk di karpet Hub",
  "tidur di matras dekat Pantry",
  "ketiduran di meja Kantin",
  "tidur pulas di Sofa Teras Lounge",
  "ketiduran di meja Kantin",
] as const;

function humanizeAgentText(text: string): string {
  return text
    .replace(/\bcreate_product\b/gi, "tambah produk baru")
    .replace(/\bdelete_product\b/gi, "hapus produk")
    .replace(/\badjust_stock\b/gi, "penyesuaian stok")
    .replace(/\bupdate_stock\b/gi, "perubahan stok")
    .replace(/\bset_stock\b/gi, "atur ulang stok")
    .replace(/\bINCOME\b/g, "pemasukan")
    .replace(/\bEXPENSE\b/g, "pengeluaran");
}

export function OfficeView() {
  const { business } = useDashboard();
  const {
    catalogAgents,
    officeOverrides,
    liveAgentKeys,
    waitingByOfficeKey,
    pendingApprovals,
    decidingTaskId,
    isRunning,
    missions,
    errorMessage,
    wsConnected,
    backendOnline,
    submitCommand,
    decideApproval,
    openClarificationModal,
    workHours,
  } = useOrchestrator();
  const [dismissedMissionId, setDismissedMissionId] = useState<string | null>(
    null
  );

  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [t, setT] = useState(0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [quickCommand, setQuickCommand] = useState("");
  const [urlFlags, setUrlFlags] = useState<{
    lapse: boolean;
    alwaysWork: boolean;
  }>({ lapse: false, alwaysWork: true });
  const [simTime, setSimTime] = useState<string | null>(null);
  const [bubbleMode, setBubbleMode] = useState<"aktif" | "ringkas" | "mati">(
    "aktif"
  );
  const [cameraMode, setCameraMode] = useState<"bebas" | "otomatis">("bebas");
  const [resetCamTick, setResetCamTick] = useState(0);
  const [nightMode, setNightMode] = useState<"tidur" | "lembur">("tidur");
  const [manualMeeting, setManualMeeting] = useState(false);
  const [miniExpanded, setMiniExpanded] = useState(false);
  const [fullOffice, setFullOffice] = useState(false);

  const anchors = useRef(new Map<string, HTMLElement>());
  const boardAnchor = useRef<HTMLElement | null>(null);
  const drive = useRef<((t: number) => void) | null>(null);

  useEffect(() => {
    const parsed = readParams(new URLSearchParams(window.location.search));
    const frame = requestAnimationFrame(() => {
      setUrlFlags({ lapse: parsed.lapse, alwaysWork: parsed.alwaysWork });
      if (parsed.time) setSimTime(parsed.time);
      setNow(new Date());
      setMounted(true);
    });

    const start = performance.now();
    const id = window.setInterval(() => {
      setT((performance.now() - start) / 1000);
      setNow(new Date());
    }, 100);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    if (!fullOffice && !openKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (openKey) setOpenKey(null);
        else setFullOffice(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullOffice, openKey]);

  const gaya: GayaId = "asli";
  const g = cariGaya(gaya);

  const allOfficeAgents: readonly Agen[] = useMemo(() => {
    if (catalogAgents.length === 0) {
      return [PEMIMPIN_AGEN, ...AGEN];
    }
    const activeByOfficeKey = new Map<string, boolean>();
    for (const item of catalogAgents) {
      const officeKey = agentCodeToOfficeKey(item.code);
      if (officeKey) {
        activeByOfficeKey.set(officeKey, item.is_active);
      }
    }
    const activeAgents = AGEN.filter(
      (ag) => activeByOfficeKey.get(ag.key) === true
    );
    return [PEMIMPIN_AGEN, ...activeAgents];
  }, [catalogAgents]);
  const laporan: Record<string, Laporan> = LAPORAN;

  const currentDate = useMemo(
    () => now ?? new Date(2026, 10, 29, 8, 15, 0),
    [now]
  );
  const lapse = urlFlags.lapse ? lapseAt(t) : null;
  const realClock = now ? hm(now) : "08:15";
  const chosenTime = lapse?.time ?? simTime;
  const displayClock = chosenTime ?? realClock;
  const phase: TimePhase = timePhase(displayClock);
  const night = isNight(displayClock);

  const clockMins = useMemo(() => {
    const [h, m] = displayClock.split(":").map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  }, [displayClock]);

  const isWorkday = urlFlags.alwaysWork || isoDay(currentDate) <= 5;
  const autoMeeting =
    isWorkday &&
    ((clockMins >= 8 * 60 + 45 && clockMins < 9 * 60 + 15) ||
      (clockMins >= 16 * 60 + 15 && clockMins < 16 * 60 + 45));
  const allHandsMeeting = manualMeeting || autoMeeting;

  const baseDesks = useMemo(
    () =>
      officeDesks(
        isoDay(currentDate),
        displayClock,
        urlFlags.alwaysWork,
        allOfficeAgents,
        laporan,
        officeOverrides,
        workHours
      ),
    [
      currentDate,
      displayClock,
      urlFlags.alwaysWork,
      allOfficeAgents,
      laporan,
      officeOverrides,
      workHours,
    ]
  );

  const desks = useMemo(
    () =>
      baseDesks.map((d) => {
        const isLive = Boolean(officeOverrides[d.desk.key]);
        // Only show real pending approvals from backend/Supabase, never static dummy items from laporan.json
        const liveWaiting = waitingByOfficeKey[d.desk.key] ?? [];

        if (isLive) {
          return {
            ...d,
            waiting: liveWaiting,
            urgent: [],
          };
        }

        if (allHandsMeeting) {
          return {
            ...d,
            waiting: liveWaiting,
            urgent: [],
            doing: {
              activity: "kerja" as const,
              label:
                d.desk.key === "pemimpin"
                  ? "memimpin meeting tim di Ruang Meeting…"
                  : "mengikuti meeting tim di Ruang Meeting…",
            },
          };
        }
        if (
          phase === "malam" &&
          nightMode === "lembur" &&
          d.doing.activity === "pulang"
        ) {
          return {
            ...d,
            waiting: liveWaiting,
            urgent: [],
            doing: {
              activity: "kerja" as const,
              label: "lembur malam di kantor…",
            },
          };
        }
        return {
          ...d,
          waiting: liveWaiting,
          urgent: [],
        };
      }),
    [baseDesks, officeOverrides, waitingByOfficeKey, allHandsMeeting, phase, nightMode]
  );

  const open = useMemo(
    () => (openKey ? desks.find((d) => d.desk.key === openKey) ?? null : null),
    [desks, openKey]
  );
  const openPendingApprovals = useMemo(
    () =>
      open
        ? pendingApprovals.filter(
            (item) => agentCodeToOfficeKey(item.agent_code) === open.desk.key
          )
        : [],
    [open, pendingApprovals]
  );
  const latestMission = missions[0] ?? null;

  const board = useMemo(() => missionBoard(desks, laporan), [desks, laporan]);

  const busyWithBubble = desks.filter(
    (d) =>
      d.doing.activity !== "pulang" &&
      (["kerja", "laporan", "belajar"].includes(d.doing.activity) ||
        d.urgent.length > 0)
  );
  const awakePool = desks.filter(
    (d) => d.bubble && d.doing.activity !== "pulang"
  );
  const bubblePool = allHandsMeeting
    ? desks
    : busyWithBubble.length > 0
      ? busyWithBubble
      : awakePool.length > 0
        ? awakePool
        : desks;

  const spotKey = bubblePool.length
    ? bubblePool[Math.floor(t / 3.2) % bubblePool.length]!.desk.key
    : null;

  const working = desks.filter((d) =>
    ["kerja", "laporan", "belajar"].includes(d.doing.activity)
  ).length;
  const resting = desks.filter((d) => d.doing.activity === "istirahat").length;
  const sleeping = desks.filter((d) => d.doing.activity === "pulang").length;
  const idle = desks.filter((d) => d.doing.activity === "siaga").length;
  const latar = g.latar && (night ? g.latar.malam : g.latar.siang);

  const cycleBubbleMode = () =>
    setBubbleMode((m) =>
      m === "aktif" ? "ringkas" : m === "ringkas" ? "mati" : "aktif"
    );

  return (
    <div
      className={`ko${fullOffice ? " is-fullscreen" : ""}`}
      data-night={night || !!g.malam || undefined}
      data-phase={phase}
      data-gaya={gaya}
      data-bubble-mode={bubbleMode}
      style={latar ? { background: latar } : undefined}
    >
      <div className="ko-stage">
        {mounted ? (
          <OfficeScene
            desks={desks}
            night={night}
            phase={phase}
            allHandsMeeting={allHandsMeeting}
            cameraMode={cameraMode}
            onCameraModeChange={setCameraMode}
            onSelectAgent={(key) => {
              setOpenKey(key);
            }}
            liveKeys={liveAgentKeys}
            resetCamTick={resetCamTick}
            boardCount={Math.min(board.items.length, 8)}
            anchors={anchors}
            boardAnchor={boardAnchor}
            cinematic
            driveRef={drive}
            gaya={gaya}
          />
        ) : (
          <div className="ko-loading">Menyiapkan kantor 3D…</div>
        )}

        {g.tiltShift && <div className="ko-tilt" aria-hidden="true" />}

        <div className="ko-layer">
          {desks.map((d, idx) => {
            const liveMeta = officeOverrides[d.desk.key];
            const isLive = Boolean(liveMeta);
            return (
              <Tag
                key={d.desk.key}
                d={d}
                index={idx}
                spot={spotKey === d.desk.key}
                isLive={isLive}
                visualState={liveMeta?.visualState}
                inMeeting={allHandsMeeting && !isLive}
                bubbleMode={bubbleMode}
                idle={
                  d.doing.activity === "siaga" || d.doing.activity === "istirahat"
                    ? idleAt(d.desk.key, t, allOfficeAgents).spot
                    : null
                }
                refFn={(el) => {
                  if (el) anchors.current.set(d.desk.key, el);
                  else anchors.current.delete(d.desk.key);
                }}
                onOpen={() => setOpenKey(d.desk.key)}
              />
            );
          })}
          <span
            className="ko-board-pin"
            ref={(el) => {
              boardAnchor.current = el;
            }}
          >
            Mission Board
          </span>
        </div>
      </div>

      {/* Top HUD */}
      <header className="ko-hud">
        <div className="ko-brand">
          <span className="ko-live" />
          <div className="ko-brand-meta">
            <b>{business?.name || KANTOR.nama}</b>
            <small>
              <span className="ko-sub-org">
                {wsConnected
                  ? "Sinkron AI Live"
                  : backendOnline
                    ? "Engine Siap"
                    : KANTOR.subjudul}{" "}
                ·{" "}
              </span>
              {liveAgentKeys.length > 0
                ? `${liveAgentKeys.length} agen menjalankan tugas AI`
                : allHandsMeeting
                  ? `📊 Meeting Tim (${desks.length} peserta)`
                  : sleeping > 0 && working === 0
                    ? `💤 ${sleeping} tidur di kantor`
                    : phase === "malam" && nightMode === "lembur" && working > 0
                      ? `🔥 ${working} lembur malam`
                      : `${working} bekerja · ${
                          resting > 0
                            ? `${resting} istirahat`
                            : sleeping > 0
                              ? `${sleeping} tidur`
                              : `${idle} santai`
                        }`}{" "}
              · {board.items.length} misi
            </small>
          </div>
        </div>

        <div className="ko-clock">
          <b>{displayClock.replace(":", ".")}</b>
          <small>
            {PHASE_LABEL[phase]}
            <span className="ko-clock-date">
              {" "}
              · {HARI[currentDate.getDay()]}, {currentDate.getDate()}{" "}
              {BULAN[currentDate.getMonth()]}
            </span>
          </small>
        </div>
      </header>

      {/* Toolbar: Jam Kerja, Mode Malam, Meeting, Balon Chat, Kamera */}
      {!lapse && (
        <div
          className="ko-toolbar"
          role="toolbar"
          aria-label="Pengaturan jam kerja dan kamera kantor 3D"
        >
          <div className="ko-time-group">
            {TIME_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`ko-tool-btn ${simTime === preset.value ? "is-active" : ""}`}
                onClick={() => setSimTime(preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {phase === "malam" && (
            <div className="ko-time-group" aria-label="Mode malam kantor">
              <button
                type="button"
                className={`ko-tool-btn ${nightMode === "tidur" ? "is-active" : ""}`}
                onClick={() => setNightMode("tidur")}
                title="Semua agen tidur pulas bareng di ruang tengah"
              >
                💤 Tidur
              </button>
              <button
                type="button"
                className={`ko-tool-btn ${nightMode === "lembur" ? "is-active" : ""}`}
                onClick={() => setNightMode("lembur")}
                title="Semua agen lembur bekerja di meja masing-masing pada malam hari"
              >
                🔥 Lembur
              </button>
            </div>
          )}

          <button
            type="button"
            className={`ko-tool-btn ko-tool-bubble ${allHandsMeeting ? "is-active" : ""}`}
            onClick={() => setManualMeeting((v) => !v)}
            title="Panggil semua agen berkumpul di Ruang Meeting untuk rapat tim bareng"
          >
            📊 {allHandsMeeting ? "Meeting: Aktif" : "Meeting"}
          </button>

          <button
            type="button"
            className="ko-tool-btn ko-tool-bubble"
            onClick={cycleBubbleMode}
            title="Ganti tampilan balon chat karakter (Aktif / Ringkas / Mati)"
          >
            💬 Balon:{" "}
            {bubbleMode === "aktif"
              ? "Aktif"
              : bubbleMode === "ringkas"
                ? "Ringkas"
                : "Mati"}
          </button>

          <div className="ko-time-group" aria-label="Mode kamera">
            <button
              type="button"
              className={`ko-tool-btn ${cameraMode === "bebas" ? "is-active" : ""}`}
              onClick={() => setCameraMode("bebas")}
              title="Mode Bebas: drag kiri putar & miringkan, klik kanan/Shift+drag atau WASD/Panah untuk geser, scroll zoom, klik karakter untuk fokus"
            >
              🎥 Bebas
            </button>
            <button
              type="button"
              className={`ko-tool-btn ${cameraMode === "otomatis" ? "is-active" : ""}`}
              onClick={() => setCameraMode("otomatis")}
              title="Mode Otomatis: kamera keliling menyorot agen secara sinematik"
            >
              🎬 Otomatis
            </button>
            {cameraMode === "bebas" && (
              <button
                type="button"
                className="ko-tool-btn"
                onClick={() => setResetCamTick((c) => c + 1)}
                title="Kembalikan posisi & zoom kamera ke awal"
              >
                ↺
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen toggle */}
      <button
        type="button"
        className="ko-view-btn"
        onClick={() => setFullOffice((v) => !v)}
        title={fullOffice ? "Keluar layar penuh (Esc)" : "Tampilkan layar penuh"}
      >
        {fullOffice ? (
          "✕ Keluar"
        ) : (
          <>
            ⛶ <span className="ko-view-extra">Layar </span>Penuh
          </>
        )}
      </button>

      {lapse && (
        <p key={lapse.act} className="ko-act">
          {lapse.title}
        </p>
      )}

      {/* Collapsible Mission Board mini pill */}
      <aside className={`ko-mini ${miniExpanded ? "is-open" : "is-min"}`}>
        <div className="ko-mini-head">
          <h2>
            Mission Board
            {!miniExpanded && (
              <span className="ko-mini-count">{board.items.length} misi</span>
            )}
          </h2>
          <button
            type="button"
            className="ko-mini-toggle"
            onClick={() => setMiniExpanded((v) => !v)}
            aria-expanded={miniExpanded}
            title={
              miniExpanded ? "Perkecil Mission Board" : "Perbesar Mission Board"
            }
          >
            {miniExpanded ? "▴ Perkecil" : "▾ Perbesar"}
          </button>
        </div>

        {miniExpanded && (
          <>
            <ul>
              {board.items.slice(0, 4).map((it, i) => (
                <li key={i}>
                  <b style={{ color: it.color }}>{it.name}</b> {it.text}
                </li>
              ))}
            </ul>
            {board.metrics.length > 0 && (
              <dl>
                {board.metrics.slice(0, 4).map((m, i) => (
                  <div key={i}>
                    <dd>{m.nilai}</dd>
                    <dt>{m.label}</dt>
                  </div>
                ))}
              </dl>
            )}
          </>
        )}
      </aside>

      {/* Quick Command Dock right inside 3D Office */}
      <div className="ko-cmd-dock" role="region" aria-label="Perintah cepat ke Agent Manager">
        {pendingApprovals.length > 0 && (
          <div className="ko-approval-notif" role="status" aria-live="polite">
            <div className="ko-approval-notif-body">
              <span className="ko-approval-notif-badge">
                Butuh Persetujuan ({pendingApprovals.length})
              </span>
              <p className="ko-approval-notif-text">
                {humanizeAgentText(pendingApprovals[0].summary)}
              </p>
            </div>
            <div className="ko-approval-notif-actions">
              <button
                type="button"
                className="ko-sheet-btn ko-sheet-approve-btn"
                disabled={decidingTaskId === pendingApprovals[0].task_id}
                onClick={() =>
                  void decideApproval(pendingApprovals[0].task_id, "approve")
                }
              >
                {decidingTaskId === pendingApprovals[0].task_id
                  ? "Memproses..."
                  : "Setujui"}
              </button>
              <button
                type="button"
                className="ko-sheet-btn ko-sheet-reject-btn"
                disabled={decidingTaskId === pendingApprovals[0].task_id}
                onClick={() =>
                  void decideApproval(pendingApprovals[0].task_id, "reject")
                }
              >
                Tolak
              </button>
            </div>
          </div>
        )}

        {!isRunning &&
          pendingApprovals.length === 0 &&
          (errorMessage ||
            (latestMission?.finalReply &&
              dismissedMissionId !== latestMission.id)) && (() => {
            const clarificationStep = latestMission?.steps.find(
              (s) =>
                s.status === "needs_clarification" &&
                s.data &&
                typeof s.data === "object" &&
                "clarification_form" in s.data
            );
            const clarificationForm = clarificationStep?.data
              ?.clarification_form as ClarificationFormPayload | undefined;
            const isWarn =
              Boolean(errorMessage) ||
              Boolean(
                latestMission?.steps.some(
                  (s) => s.status === "needs_clarification"
                )
              );
            const notifText = errorMessage
              ? errorMessage
              : humanizeAgentText(latestMission?.finalReply || "");
            return (
              <div
                className={`ko-reply-notif ${isWarn ? "is-warn" : ""}`}
                role={isWarn ? "alert" : "status"}
                aria-live="polite"
              >
                <div className="ko-approval-notif-body">
                  <span className="ko-reply-notif-badge">
                    {isWarn
                      ? "⚠ Peringatan · Data Belum Lengkap"
                      : "💬 Balasan Bima (Manager)"}
                  </span>
                  <p className="ko-reply-notif-text">{notifText}</p>
                </div>
                <div className="ko-approval-notif-actions">
                  {clarificationForm && latestMission && (
                    <button
                      type="button"
                      className="ko-sheet-btn ko-sheet-approve-btn"
                      onClick={() =>
                        openClarificationModal(
                          latestMission.id,
                          clarificationForm
                        )
                      }
                    >
                      Lengkapi Data
                    </button>
                  )}
                  <Link
                    href="/dashboard/command-center"
                    className="ko-cmd-detail-link"
                    onClick={() => setFullOffice(false)}
                  >
                    Buka Rincian
                  </Link>
                  {latestMission && !errorMessage && (
                    <button
                      type="button"
                      className="ko-reply-close"
                      aria-label="Tutup notifikasi"
                      onClick={() => setDismissedMissionId(latestMission.id)}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

        {(isRunning || (latestMission && liveAgentKeys.length > 0)) && (
          <div className="ko-cmd-live-banner" aria-live="polite">
            <div className="ko-cmd-live-info">
              <span className="ko-live-dot" aria-hidden="true" />
              <span>
                {isRunning
                  ? latestMission?.goalSummary ||
                    "Bima (Manager) sedang membagi tugas ke tim agen..."
                  : latestMission?.goalSummary ||
                    `${liveAgentKeys.length} agen aktif menyelesaikan tugas`}
              </span>
            </div>
            <Link
              href="/dashboard/command-center"
              className="ko-cmd-detail-link"
              onClick={() => setFullOffice(false)}
            >
              Buka Rincian
            </Link>
          </div>
        )}

        <form
          className="ko-cmd-form"
          onSubmit={(e) => {
            e.preventDefault();
            const text = quickCommand.trim();
            if (!text || isRunning) return;
            setQuickCommand("");
            void submitCommand(text);
          }}
        >
          <label htmlFor="ko-quick-cmd-input" className="ko-sr-only">
            Perintah untuk Bima (Agent Manager)
          </label>
          <input
            id="ko-quick-cmd-input"
            type="text"
            className="ko-cmd-input"
            placeholder="Perintah ke Bima (Manager): misal rekap kas minggu ini atau cek stok gudang..."
            value={quickCommand}
            disabled={isRunning || !business}
            onChange={(e) => setQuickCommand(e.target.value)}
          />
          <button
            type="submit"
            className="ko-cmd-submit"
            disabled={isRunning || !business || quickCommand.trim().length === 0}
          >
            {isRunning ? "Bekerja..." : "Kirim"}
          </button>
        </form>
      </div>

      {/* Agent detail popup when clicking a 3D character or pill */}
      {open && (
        <div
          className="ko-sheet"
          role="dialog"
          aria-label={open.agen.nama}
          onClick={() => setOpenKey(null)}
        >
          <div className="ko-sheet-in" onClick={(e) => e.stopPropagation()}>
            <h3>
              {open.agen.ikon ?? "🤖"} {open.agen.nama}{" "}
              <small>{open.agen.tugas}</small>
            </h3>
            <p>
              Sekarang: <b>{open.doing.label}</b>
            </p>
            {open.bubble && <p className="ko-sheet-sum">{humanizeAgentText(open.bubble)}</p>}
            {open.urgent.length > 0 && (
              <p className="ko-sheet-urgent">⚠ {open.urgent.join(" · ")}</p>
            )}
            {openPendingApprovals.length > 0 && (
              <div className="ko-sheet-approval-list" aria-label="Tugas menunggu persetujuan">
                {openPendingApprovals.map((item) => {
                  const busy = decidingTaskId === item.task_id;
                  return (
                    <div key={item.task_id} className="ko-sheet-approval-card">
                      <p className="ko-sheet-approval-text">
                        <strong>Menunggu persetujuan:</strong>{" "}
                        {humanizeAgentText(item.summary)}
                      </p>
                      <div className="ko-sheet-approval-btns">
                        <button
                          type="button"
                          className="ko-sheet-btn ko-sheet-approve-btn"
                          disabled={busy}
                          onClick={() => void decideApproval(item.task_id, "approve")}
                        >
                          {busy ? "Memproses..." : "Setujui"}
                        </button>
                        <button
                          type="button"
                          className="ko-sheet-btn ko-sheet-reject-btn"
                          disabled={busy}
                          onClick={() => void decideApproval(item.task_id, "reject")}
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="ko-sheet-actions">
              <Link
                href="/dashboard/command-center"
                className="ko-sheet-btn ko-sheet-btn-primary"
                onClick={() => {
                  setOpenKey(null);
                  setFullOffice(false);
                }}
              >
                Buka Command Center
              </Link>
              <button
                type="button"
                className="ko-sheet-btn"
                onClick={() => setOpenKey(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Tag({
  d,
  index,
  spot,
  isLive = false,
  visualState,
  inMeeting = false,
  bubbleMode,
  idle,
  refFn,
  onOpen,
}: {
  d: DeskState;
  index: number;
  spot: boolean;
  isLive?: boolean;
  visualState?: Visual3DState;
  inMeeting?: boolean;
  bubbleMode: "aktif" | "ringkas" | "mati";
  idle: IdleSpot | null;
  refFn: (el: HTMLElement | null) => void;
  onOpen: () => void;
}) {
  const a = d.doing.activity;
  const isSleeping = !inMeeting && !isLive && a === "pulang";
  const sleepLabel = SLEEP_SPOT_LABELS[index % SLEEP_SPOT_LABELS.length]!;
  const label = isLive
    ? d.doing.label
    : inMeeting
      ? d.desk.key === "pemimpin"
        ? "memimpin rapat & presentasi tim"
        : "diskusi bareng di Ruang Meeting"
      : isSleeping
        ? sleepLabel
        : a === "istirahat"
          ? idle === "game"
            ? "main game bareng di Hub"
            : idle === "kantin"
              ? "makan siang di Kantin"
              : idle === "kopi"
                ? "seduh kopi di Pantry"
                : idle === "sofa"
                  ? "cerita santai di sofa"
                  : "istirahat siang"
          : idle
            ? IDLE_LABEL[idle]
            : d.doing.label;

  const isLeader = d.desk.key === "pemimpin";
  const hasUrgent = !isSleeping && !inMeeting && d.urgent.length > 0;

  const showBubble =
    bubbleMode !== "mati" &&
    (isLive ||
      (bubbleMode === "aktif" &&
        spot &&
        (inMeeting ||
          isSleeping ||
          Boolean(d.bubble) ||
          ["kerja", "laporan", "belajar"].includes(a))));

  const statusMeta = isLive
    ? visualState === "waiting_approval"
      ? { badge: "MENUNGGU PERSETUJUAN", tone: "rest" }
      : a === "laporan" || visualState === "done"
        ? { badge: "SETOR HASIL", tone: "done" }
        : visualState === "walking_to"
          ? { badge: "MENUJU MEJA", tone: "live" }
          : { badge: "AKTIF BEKERJA", tone: "live" }
    : inMeeting
      ? {
          badge: isLeader ? "📊 PRESENTASI TIM" : "📊 MEETING TIM",
          tone: "done",
        }
      : isSleeping
        ? { badge: "💤 MODE TIDUR", tone: "sleep" }
        : hasUrgent
          ? { badge: "⚠ MENDESAK", tone: "urgent" }
          : a === "kerja"
            ? { badge: "⚡ BEKERJA", tone: "work" }
            : a === "laporan"
              ? { badge: "📄 LAPORAN", tone: "done" }
              : a === "belajar"
                ? { badge: "📖 EVALUASI", tone: "learn" }
                : a === "istirahat"
                  ? { badge: "☕ ISTIRAHAT", tone: "rest" }
                  : { badge: "● SIAGA", tone: "idle" };

  const bubbleText = isLive
    ? d.bubble ?? d.doing.label
    : inMeeting
      ? isLeader
        ? "Memaparkan target hari ini & sinkronisasi progres seluruh divisi di depan tim!"
        : "Melaporkan progres divisi & mencatat poin arahan dari Pemimpin."
      : isSleeping
        ? `Zzz… ${sleepLabel}`
        : hasUrgent
          ? d.urgent[0]!
          : a === "kerja" || a === "laporan" || a === "belajar"
            ? d.doing.label.charAt(0).toUpperCase() + d.doing.label.slice(1)
            : d.bubble ?? label;

  const think =
    bubbleMode === "mati"
      ? null
      : inMeeting
        ? "📊"
        : isSleeping
          ? "💤"
          : a === "kerja"
            ? "⚡"
            : a === "laporan"
              ? "📄"
              : a === "belajar"
                ? "📖"
                : a === "istirahat"
                  ? idle === "game"
                    ? "🎮"
                    : idle === "kantin"
                      ? "🍱"
                      : idle === "sofa"
                        ? "💬"
                        : "☕"
                  : idle === "game"
                    ? "🎮"
                    : idle === "sofa"
                      ? "💬"
                      : idle === "kopi"
                        ? "☕"
                        : idle === "kantin"
                          ? "🍱"
                          : idle === "meeting"
                            ? "📊"
                            : idle === "print"
                              ? "🖨️"
                              : idle === "arsip"
                                ? "📦"
                                : idle === "toilet"
                                  ? "🧼"
                                  : idle === "papan"
                                    ? "📌"
                                    : null;

  const hasAlert = d.waiting.length > 0 || hasUrgent;

  return (
    <div
      className="ko-tag"
      ref={refFn}
      data-act={a}
      data-spot={spot || undefined}
      data-alert={hasAlert || undefined}
      data-live={isLive || undefined}
      style={{ ["--agent" as string]: d.desk.color }}
    >
      <div className="ko-tag-in">
        {showBubble && (
          <div className="ko-bubble" data-tone={statusMeta.tone}>
            <span className="ko-bubble-head">
              {isLive && <i className="ko-live-dot" />}
              {statusMeta.badge}
            </span>
            <p className="ko-bubble-text">{humanizeAgentText(bubbleText)}</p>
          </div>
        )}
        {think && !showBubble && (
          <span className={`ko-think ${isSleeping ? "ko-zzz" : ""}`}>
            {think}
          </span>
        )}
        <div className="ko-tag-row">
          <button
            type="button"
            className="ko-name"
            onClick={onOpen}
            title={`${d.agen.nama}: ${label}`}
          >
            <span className="ko-dot" />
            <span className="ko-name-text">
              {isLeader && "👔 "}
              {d.agen.nama}
            </span>
          </button>
          {d.waiting.length > 0 && (
            <button
              type="button"
              className="ko-bang"
              onClick={onOpen}
              aria-label={`${d.waiting.length} butir menunggu keputusan`}
            >
              !
            </button>
          )}
          {d.urgent.length > 0 && <span className="ko-urgent">⚠</span>}
        </div>
      </div>
    </div>
  );
}
