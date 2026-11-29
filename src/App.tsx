import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AGEN, KANTOR, LAPORAN, type Laporan } from './config';
import { cariGaya, type GayaId } from './gaya/daftar';
import { IDLE_LABEL, idleAt, isNight, isoDay, lapseAt, missionBoard, officeDesks, params as readParams, timePhase, type DeskState, type IdleSpot, type TimePhase } from './office';
import { PEMIMPIN_DEFAULT, hydrateAgentProfile, runLeaderOrchestration } from './ai';
import './components/dashboard.css';
import { Sidebar } from './components/Sidebar';
import { CommandCenter } from './components/CommandCenter';
import { AgentManager } from './components/AgentManager';
import { ReportsView } from './components/ReportsView';
import { MissionBoardView } from './components/MissionBoardView';
import { ApiSettingsView } from './components/ApiSettingsView';
import type { AgentProfile, ApiSettings, DashboardTab, LiveOverride, MissionRun } from './types/dashboard';

const OfficeScene = lazy(() => import('./OfficeScene'));

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

const KUNCI_LEADER = 'kantor_leader_profile_v6';
const KUNCI_AGENTS = 'kantor_custom_agents_v7';
const KUNCI_LAPORAN = 'kantor_custom_laporan_v2';
const KUNCI_API = 'kantor_api_settings_v1';
const KUNCI_MISSIONS = 'kantor_missions_v1';

export default function App() {
  const p = useMemo(() => readParams(new URLSearchParams(location.search)), []);
  const [now, setNow] = useState(() => new Date());
  const [t, setT] = useState(0);
  const [open, setOpen] = useState<DeskState | null>(null);
  const drive = useRef<((t: number) => void) | null>(null);
  const anchors = useRef(new Map<string, HTMLElement>());
  const boardAnchor = useRef<HTMLElement | null>(null);

  // Dashboard navigation & view state
  const [activeTab, setActiveTab] = useState<DashboardTab>('kantor');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [fullOffice, setFullOffice] = useState(false);
  const [miniExpanded, setMiniExpanded] = useState(false);
  const [simTime, setSimTime] = useState<string | null>(() => p.time);
  const [bubbleMode, setBubbleMode] = useState<'aktif' | 'ringkas' | 'mati'>('aktif');
  const [cameraMode, setCameraMode] = useState<'bebas' | 'otomatis'>('bebas');
  const [resetCamTick, setResetCamTick] = useState(0);
  // Mode malam bisa diubah kapan saja antara Tidur bareng di Hub vs Lembur di meja; plus Meeting Tim bareng!
  const [nightMode, setNightMode] = useState<'tidur' | 'lembur'>('tidur');
  const [manualMeeting, setManualMeeting] = useState(false);

  // Quick command input inside 3D Office
  const [quickCmd, setQuickCmd] = useState('');

  // Leader profile state
  const [leader, setLeader] = useState<AgentProfile>(() => {
    try {
      const saved = localStorage.getItem(KUNCI_LEADER);
      if (saved) return hydrateAgentProfile(JSON.parse(saved));
    } catch {
      /* abaikan */
    }
    return PEMIMPIN_DEFAULT;
  });

  // Staff Agents state
  const [agents, setAgents] = useState<AgentProfile[]>(() => {
    try {
      const saved = localStorage.getItem(KUNCI_AGENTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((x: AgentProfile) => x.key !== 'pemimpin').map(hydrateAgentProfile);
        }
      }
    } catch {
      /* abaikan */
    }
    return AGEN.map(hydrateAgentProfile);
  });

  // Laporan state
  const [laporan, setLaporan] = useState<Record<string, Laporan>>(() => {
    const base: Record<string, Laporan> = {
      pemimpin: {
        ringkasan: 'Siap menerima perintah Bos & mengkoordinasikan seluruh staf kantor.',
        menunggu: [],
        mendesak: [],
        angka: [{ label: 'Tim Siaga', nilai: '100%' }],
      },
      ...LAPORAN,
    };
    try {
      const saved = localStorage.getItem(KUNCI_LAPORAN);
      if (saved) return { ...base, ...JSON.parse(saved) };
    } catch {
      /* abaikan */
    }
    return base;
  });

  // API Settings state
  const [apiSettings, setApiSettings] = useState<ApiSettings>(() => {
    try {
      const saved = localStorage.getItem(KUNCI_API);
      if (saved) return JSON.parse(saved);
    } catch {
      /* abaikan */
    }
    return {
      provider: 'gemini',
      apiKey: '',
      model: 'gemini-2.0-flash',
      systemPrompt: 'Kantor AI bisnis Indonesia. Berikan hasil akurat, ringkas, dan siap dieksekusi oleh pemilik usaha.',
    };
  });

  // Missions & live 3D overrides during orchestration
  const [missions, setMissions] = useState<MissionRun[]>(() => {
    try {
      const saved = localStorage.getItem(KUNCI_MISSIONS);
      if (saved) return JSON.parse(saved);
    } catch {
      /* abaikan */
    }
    return [];
  });
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [missionRunning, setMissionRunning] = useState(false);
  const [liveOverrides, setLiveOverrides] = useState<Record<string, LiveOverride>>({});

  const saveLeader = (next: AgentProfile) => {
    setLeader(next);
    try {
      localStorage.setItem(KUNCI_LEADER, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  const saveAgents = (next: AgentProfile[]) => {
    setAgents(next);
    try {
      localStorage.setItem(KUNCI_AGENTS, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  const saveLaporan = (next: Record<string, Laporan>) => {
    setLaporan(next);
    try {
      localStorage.setItem(KUNCI_LAPORAN, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  const saveApi = (next: ApiSettings) => {
    setApiSettings(next);
    try {
      localStorage.setItem(KUNCI_API, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  const persistMissions = (next: MissionRun[]) => {
    setMissions(next);
    try {
      localStorage.setItem(KUNCI_MISSIONS, JSON.stringify(next.slice(0, 20)));
    } catch {
      /* abaikan */
    }
  };

  // Jalankan perintah ke Pemimpin -> bagi tugas ke agen -> tampilkan progres live di 3D -> simpan hasil!
  const handleSubmitCommand = async (perintah: string) => {
    if (missionRunning) return;
    setMissionRunning(true);

    let latestList: MissionRun[] = missions;
    const syncRun = (run: MissionRun) => {
      setActiveMissionId(run.id);
      const exists = latestList.some((m) => m.id === run.id);
      latestList = exists ? latestList.map((m) => (m.id === run.id ? run : m)) : [run, ...latestList];
      persistMissions(latestList);

      // Update live 3D overrides based on mission phase
      const ov: Record<string, LiveOverride> = {};
      if (run.status === 'menganalisis') {
        ov[leader.key] = {
          activity: 'kerja',
          label: 'menganalisis perintah & memilih tim…',
          bubble: `Memecah perintah Bos: "${run.perintah}"`,
        };
      } else if (run.status === 'mendelegasikan') {
        ov[leader.key] = {
          activity: 'kerja',
          label: `mengawasi ${run.delegasi.length} agen…`,
          bubble: run.rencanaPemimpin ?? 'Membagi tugas ke tim…',
        };
        for (const d of run.delegasi) {
          ov[d.agentKey] =
            d.status === 'kerja'
              ? {
                  activity: 'kerja',
                  label: 'mengerjakan tugas Pemimpin…',
                  bubble: d.instruksi,
                }
              : {
                  activity: 'laporan',
                  label: 'menyetor hasil ke Pemimpin ✓',
                  bubble: `✓ Selesai setor ke ${leader.nama}`,
                };
        }
      } else if (run.status === 'merangkum') {
        ov[leader.key] = {
          activity: 'laporan',
          label: 'merangkum laporan akhir Bos…',
          bubble: 'Menyusun rangkuman eksekutif dari seluruh staf…',
        };
      }
      setLiveOverrides(ov);
    };

    const finished = await runLeaderOrchestration(perintah, leader, agents, apiSettings, syncRun);

    // Update laporan harian agen & butir persetujuan bila ada [PERLU KEPUTUSAN: ...]
    if (finished.status === 'selesai') {
      const nextLap = { ...laporan };
      const decisions = Array.from((finished.laporanAkhir ?? '').matchAll(/\[PERLU KEPUTUSAN:\s*([^\]]+)\]/gi)).map(
        (m) => m[1]!.trim()
      );
      nextLap[leader.key] = {
        ...(nextLap[leader.key] ?? {}),
        ringkasan: `Selesai merangkum misi: "${perintah}" (${finished.delegasi.length} staf terlibat).`,
        menunggu: [...(nextLap[leader.key]?.menunggu ?? []), ...decisions],
        angka: [{ label: 'Misi Selesai', nilai: String(latestList.filter((m) => m.status === 'selesai').length) }],
      };
      for (const d of finished.delegasi) {
        if (d.hasil) {
          nextLap[d.agentKey] = {
            ...(nextLap[d.agentKey] ?? {}),
            ringkasan: d.hasil.replace(/[#*`]/g, '').split('\n').filter(Boolean)[0] ?? d.instruksi,
          };
        }
      }
      saveLaporan(nextLap);
    }

    // Pertahankan indikator selesai sebentar di 3D lalu kembali ke jadwal normal
    setTimeout(() => setLiveOverrides({}), 3500);
    setMissionRunning(false);
  };

  // Agent CRUD
  const handleAddAgent = (newAgent: AgentProfile) => {
    saveAgents([...agents, newAgent]);
    saveLaporan({
      ...laporan,
      [newAgent.key]: {
        ringkasan: `${newAgent.nama} siap menjalankan peran ${newAgent.tugas}.`,
        menunggu: [],
        mendesak: [],
        angka: [{ label: 'Status', nilai: 'Siap' }],
      },
    });
  };

  const handleUpdateAgent = (key: string, updated: AgentProfile) => {
    saveAgents(agents.map((a) => (a.key === key ? updated : a)));
  };

  const handleDeleteAgent = (key: string) => {
    saveAgents(agents.filter((a) => a.key !== key));
  };

  const handleResetAgents = () => {
    if (confirm('Kembalikan Pemimpin, daftar agen, dan laporan ke pengaturan awal?')) {
      saveLeader(PEMIMPIN_DEFAULT);
      saveAgents(AGEN.map(hydrateAgentProfile));
      saveLaporan({
        pemimpin: {
          ringkasan: 'Siap menerima perintah Bos & mengkoordinasikan seluruh staf kantor.',
          menunggu: [],
          mendesak: [],
          angka: [{ label: 'Tim Siaga', nilai: '100%' }],
        },
        ...LAPORAN,
      });
    }
  };

  const handleApproveWaiting = (agentKey: string, index: number) => {
    const cur = laporan[agentKey];
    if (!cur?.menunggu) return;
    saveLaporan({ ...laporan, [agentKey]: { ...cur, menunggu: cur.menunggu.filter((_, i) => i !== index) } });
  };

  const handleResolveUrgent = (agentKey: string, index: number) => {
    const cur = laporan[agentKey];
    if (!cur?.mendesak) return;
    saveLaporan({ ...laporan, [agentKey]: { ...cur, mendesak: cur.mendesak.filter((_, i) => i !== index) } });
  };

  const handleUpdateRingkasan = (agentKey: string, text: string) => {
    saveLaporan({ ...laporan, [agentKey]: { ...(laporan[agentKey] ?? {}), ringkasan: text } });
  };

  // Fokus 1 gaya asli saja (tanpa pemilih gaya)
  const gaya: GayaId = 'asli';
  const g = cariGaya(gaya);

  useEffect(() => {
    if (p.rec) {
      const w = window as unknown as { __koFrame?: (t: number) => boolean };
      w.__koFrame = (x: number) => {
        flushSync(() => setT(x));
        drive.current?.(x);
        return !!drive.current;
      };
      return () => void delete w.__koFrame;
    }
    const start = performance.now();
    const id = window.setInterval(() => {
      setT((performance.now() - start) / 1000);
      setNow(new Date());
    }, 100);
    return () => window.clearInterval(id);
  }, [p.rec]);

  // Selalu sinkronkan koordinat denah bawaan untuk agen katalog (mencegah meja melenceng saat Hot Reload / update denah)
  const syncedLeader = useMemo(
    () => ({ ...leader, x: PEMIMPIN_DEFAULT.x, z: PEMIMPIN_DEFAULT.z, rot: PEMIMPIN_DEFAULT.rot }),
    [leader],
  );
  const syncedAgents = useMemo(() => {
    const map = new Map(AGEN.map((a) => [a.key, a]));
    return agents.map((a) => {
      const def = map.get(a.key);
      return def ? { ...a, x: def.x, z: def.z, rot: def.rot, ruang: def.ruang } : a;
    });
  }, [agents]);
  const allOfficeAgents = useMemo(() => [syncedLeader, ...syncedAgents], [syncedLeader, syncedAgents]);
  const lapse = p.lapse ? lapseAt(t) : null;
  const realClock = hm(now);
  const chosenTime = lapse?.time ?? simTime;
  const displayClock = chosenTime ?? realClock;
  const phase: TimePhase = timePhase(displayClock);
  const night = isNight(displayClock);

  // Jadwal Meeting Tim otomatis sewaktu-waktu (Briefing Pagi 08:45–09:15 & Evaluasi Sore 16:15–16:45) + tombol manual 1-klik!
  const clockMins = (() => {
    const [h, m] = displayClock.split(':').map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  })();
  const isWorkday = p.alwaysWork || isoDay(now) <= 5;
  const autoMeeting =
    !p.rec &&
    isWorkday &&
    ((clockMins >= 8 * 60 + 45 && clockMins < 9 * 60 + 15) || (clockMins >= 16 * 60 + 15 && clockMins < 16 * 60 + 45));
  const allHandsMeeting = manualMeeting || autoMeeting;

  const baseDesks = officeDesks(isoDay(now), displayClock, p.alwaysWork, allOfficeAgents, laporan, liveOverrides);
  const desks = useMemo(
    () =>
      baseDesks.map((d) => {
        if (liveOverrides[d.desk.key]) return d;
        if (allHandsMeeting) {
          return {
            ...d,
            doing: {
              activity: 'kerja' as const,
              label: d.desk.key === 'pemimpin' ? 'memimpin meeting tim di Ruang Meeting…' : 'mengikuti meeting tim di Ruang Meeting…',
            },
          };
        }
        if (phase === 'malam' && nightMode === 'lembur' && d.doing.activity === 'pulang') {
          return {
            ...d,
            doing: { activity: 'kerja' as const, label: 'lembur malam di kantor…' },
          };
        }
        return d;
      }),
    [baseDesks, liveOverrides, allHandsMeeting, phase, nightMode],
  );
  const board = missionBoard(desks, laporan);
  const activeOverrideKeys = Object.keys(liveOverrides);
  const busyWithBubble = desks.filter((d) => d.doing.activity !== 'pulang' && (['kerja', 'laporan', 'belajar'].includes(d.doing.activity) || d.urgent.length > 0));
  const awakePool = desks.filter((d) => d.bubble && d.doing.activity !== 'pulang');
  const bubblePool = allHandsMeeting ? desks : busyWithBubble.length > 0 ? busyWithBubble : awakePool.length > 0 ? awakePool : desks;
  const spotKey =
    activeOverrideKeys.length > 0
      ? activeOverrideKeys[Math.floor(t / 2.2) % activeOverrideKeys.length]!
      : bubblePool.length
        ? bubblePool[Math.floor(t / 3.2) % bubblePool.length]!.desk.key
        : null;
  const working = desks.filter((d) => ['kerja', 'laporan', 'belajar'].includes(d.doing.activity)).length;
  const resting = desks.filter((d) => d.doing.activity === 'istirahat').length;
  const sleeping = desks.filter((d) => d.doing.activity === 'pulang').length;
  const idle = desks.filter((d) => d.doing.activity === 'siaga').length;
  const latar = g.latar && (night ? g.latar.malam : g.latar.siang);
  const PHASE_LABEL: Record<TimePhase, string> = {
    pagi: '🌅 Pagi',
    siang: '☀️ Siang',
    sore: '🌇 Sore',
    malam: '🌙 Malam',
  };
  const TIME_PRESETS = [
    { label: 'Live', value: null },
    { label: '🌅 Pagi', value: '08:15' },
    { label: '☕ Istirahat', value: '12:15' },
    { label: '🌇 Sore', value: '15:50' },
    { label: '🌙 Malam', value: '22:00' },
  ] as const;
  const cycleBubbleMode = () => setBubbleMode((m) => (m === 'aktif' ? 'ringkas' : m === 'ringkas' ? 'mati' : 'aktif'));

  const waitingCount = desks.reduce((sum, d) => sum + d.waiting.length, 0);
  const urgentCount = desks.reduce((sum, d) => sum + d.urgent.length, 0);
  const latestMission = missions[0] ?? null;

  // Pure 3D scene for video recording (?rekam=1)
  if (p.rec) {
    return (
      <div className="ko" data-night={night || !!g.malam || undefined} data-gaya={gaya} style={latar ? { background: latar } : undefined}>
        <div className="ko-stage">
          <Suspense fallback={<div className="ko-loading">Menyiapkan kantor…</div>}>
            <OfficeScene
              desks={desks}
              night={night}
              phase={phase}
              boardCount={Math.min(board.items.length, 8)}
              anchors={anchors}
              boardAnchor={boardAnchor}
              cinematic
              manual={p.rec}
              drive={drive}
              gaya={gaya}
            />
          </Suspense>
          {g.tiltShift && <div className="ko-tilt" aria-hidden="true" />}
          <div className="ko-layer">
            {desks.map((d, idx) => (
              <Tag
                key={d.desk.key}
                d={d}
                index={idx}
                spot={spotKey === d.desk.key}
                isLive={!!liveOverrides[d.desk.key]}
                bubbleMode={bubbleMode}
                idle={d.doing.activity === 'siaga' || d.doing.activity === 'istirahat' ? idleAt(d.desk.key, t, allOfficeAgents).spot : null}
                refFn={(el) => (el ? anchors.current.set(d.desk.key, el) : anchors.current.delete(d.desk.key))}
                onOpen={() => setOpen(d)}
              />
            ))}
            <span className="ko-board-pin" ref={(el) => void (boardAnchor.current = el)}>
              Mission Board
            </span>
          </div>
        </div>

        <header className="ko-hud">
          <div className="ko-brand">
            <span className="ko-live" />
            <div>
              <b>{KANTOR.nama}</b>
              <small>
                {KANTOR.subjudul} · {working} bekerja · {idle} santai · {board.items.length} misi
              </small>
            </div>
          </div>
          <div className="ko-clock">
            <b>{displayClock.replace(':', '.')}</b>
            <small>
              {HARI[now.getDay()]}, {now.getDate()} {BULAN[now.getMonth()]} {now.getFullYear()}
            </small>
          </div>
        </header>

        {lapse && lapse.inAct < 3 && (
          <p key={lapse.act} className="ko-act" style={{ animation: 'none', opacity: Math.max(0, Math.min(1, lapse.inAct * 3, (3 - lapse.inAct) * 2)) }}>
            {lapse.title}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="dash-container">
      {!fullOffice && (
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          agentCount={agents.length}
          waitingCount={waitingCount}
          urgentCount={urgentCount}
          missionRunning={missionRunning}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      )}

      <main className="dash-main">
        {fullOffice && (
          <button
            type="button"
            className="dash-view-btn"
            onClick={() => setFullOffice(false)}
            style={{ left: 16, right: 'auto' }}
          >
            ◀ Menu Dashboard
          </button>
        )}

        {/* 3D Office Stage */}
        <div
          className="dash-office-container"
          style={{
            display: activeTab === 'kantor' ? 'block' : 'none',
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        >
          <div className="ko" data-night={night || !!g.malam || undefined} data-phase={phase} data-gaya={gaya} style={latar ? { background: latar } : undefined}>
            <div className="ko-stage">
              <Suspense fallback={<div className="ko-loading">Menyiapkan kantor…</div>}>
                <OfficeScene
                  desks={desks}
                  night={night}
                  phase={phase}
                  allHandsMeeting={allHandsMeeting}
                  cameraMode={cameraMode}
                  onCameraModeChange={setCameraMode}
                  onSelectAgent={(key) => {
                    const found = desks.find((x) => x.desk.key === key);
                    if (found) setOpen(found);
                  }}
                  liveKeys={activeOverrideKeys}
                  resetCamTick={resetCamTick}
                  boardCount={Math.min(board.items.length, 8)}
                  anchors={anchors}
                  boardAnchor={boardAnchor}
                  cinematic
                  manual={p.rec}
                  drive={drive}
                  gaya={gaya}
                />
              </Suspense>
              {g.tiltShift && <div className="ko-tilt" aria-hidden="true" />}
              <div className="ko-layer">
                {desks.map((d, idx) => (
                  <Tag
                    key={d.desk.key}
                    d={d}
                    index={idx}
                    spot={spotKey === d.desk.key}
                    isLive={!!liveOverrides[d.desk.key]}
                    inMeeting={allHandsMeeting && !liveOverrides[d.desk.key]}
                    bubbleMode={bubbleMode}
                    idle={d.doing.activity === 'siaga' || d.doing.activity === 'istirahat' ? idleAt(d.desk.key, t, allOfficeAgents).spot : null}
                    refFn={(el) => (el ? anchors.current.set(d.desk.key, el) : anchors.current.delete(d.desk.key))}
                    onOpen={() => setOpen(d)}
                  />
                ))}
                <span className="ko-board-pin" ref={(el) => void (boardAnchor.current = el)}>
                  Mission Board
                </span>
              </div>
            </div>

            <header className="ko-hud">
              <div className="ko-brand">
                <span className="ko-live" />
                <div>
                  <b>{KANTOR.nama}</b>
                  <small>
                    {KANTOR.subjudul} ·{' '}
                    {allHandsMeeting
                      ? `📊 Meeting Tim (${desks.length} peserta)`
                      : sleeping > 0 && working === 0
                        ? `💤 ${sleeping} tidur di kantor`
                        : phase === 'malam' && nightMode === 'lembur' && working > 0
                          ? `🔥 ${working} lembur malam`
                          : `${working} bekerja · ${resting > 0 ? `${resting} istirahat` : sleeping > 0 ? `${sleeping} tidur` : `${idle} santai`}`}{' '}
                    · {board.items.length} misi
                  </small>
                </div>
              </div>
              <div className="ko-clock">
                <b>{displayClock.replace(':', '.')}</b>
                <small>
                  {PHASE_LABEL[phase]} · {HARI[now.getDay()]}, {now.getDate()} {BULAN[now.getMonth()]}
                </small>
              </div>
            </header>

            {/* Kontrol cepat Fitur Jam Kerja (P1) & Mode Balon Chat (P0) */}
            {!lapse && (
              <div className="ko-toolbar" role="toolbar" aria-label="Pengaturan jam kerja dan balon chat">
                <div className="ko-time-group">
                  {TIME_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={`ko-tool-btn ${simTime === preset.value ? 'is-active' : ''}`}
                      onClick={() => setSimTime(preset.value)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                {phase === 'malam' && (
                  <div className="ko-time-group" aria-label="Mode malam kantor">
                    <button
                      type="button"
                      className={`ko-tool-btn ${nightMode === 'tidur' ? 'is-active' : ''}`}
                      onClick={() => setNightMode('tidur')}
                      title="Semua agen tidur pulas bareng di ruang tengah"
                    >
                      💤 Tidur
                    </button>
                    <button
                      type="button"
                      className={`ko-tool-btn ${nightMode === 'lembur' ? 'is-active' : ''}`}
                      onClick={() => setNightMode('lembur')}
                      title="Semua agen lembur bekerja di meja masing-masing pada malam hari"
                    >
                      🔥 Lembur
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className={`ko-tool-btn ko-tool-bubble ${allHandsMeeting ? 'is-active' : ''}`}
                  onClick={() => setManualMeeting((v) => !v)}
                  title="Panggil semua agen berkumpul di Ruang Meeting untuk rapat tim bareng (juga aktif otomatis 08:45 & 16:15)"
                >
                  📊 {allHandsMeeting ? 'Meeting: Aktif' : 'Meeting'}
                </button>
                <button
                  type="button"
                  className="ko-tool-btn ko-tool-bubble"
                  onClick={cycleBubbleMode}
                  title="Ganti tampilan balon chat karakter (Aktif / Ringkas / Mati)"
                >
                  💬 Balon: {bubbleMode === 'aktif' ? 'Aktif' : bubbleMode === 'ringkas' ? 'Ringkas' : 'Mati'}
                </button>
                <div className="ko-time-group" aria-label="Mode kamera">
                  <button
                    type="button"
                    className={`ko-tool-btn ${cameraMode === 'bebas' ? 'is-active' : ''}`}
                    onClick={() => setCameraMode('bebas')}
                    title="Mode Bebas: drag kiri putar & miringkan, klik kanan/tengah/Shift+drag atau WASD/Panah untuk geser ke semua ruangan, scroll zoom, klik karakter untuk fokus"
                  >
                    🎥 Bebas
                  </button>
                  <button
                    type="button"
                    className={`ko-tool-btn ${cameraMode === 'otomatis' ? 'is-active' : ''}`}
                    onClick={() => setCameraMode('otomatis')}
                    title="Mode Otomatis: kamera keliling menyorot agen secara sinematik"
                  >
                    🎬 Otomatis
                  </button>
                  {cameraMode === 'bebas' && (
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

            {lapse && (
              <p key={lapse.act} className="ko-act">
                {lapse.title}
              </p>
            )}

            <aside className={`ko-mini ${miniExpanded ? 'is-open' : 'is-min'}`}>
              <div className="ko-mini-head">
                <h2>
                  Mission Board
                  {!miniExpanded && <span className="ko-mini-count">{board.items.length} misi</span>}
                </h2>
                <button
                  type="button"
                  className="ko-mini-toggle"
                  onClick={() => setMiniExpanded((v) => !v)}
                  aria-expanded={miniExpanded}
                  title={miniExpanded ? 'Perkecil Mission Board' : 'Perbesar Mission Board'}
                >
                  {miniExpanded ? '▴ Perkecil' : '▾ Perbesar'}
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

            {!fullOffice && (
              <button
                type="button"
                className="dash-view-btn"
                style={{ top: 88, right: 16 }}
                onClick={() => setFullOffice(true)}
                title="Sembunyikan Sidebar"
              >
                ⛶ Layar Penuh
              </button>
            )}

            {/* Floating Quick Command Bar to Pemimpin inside 3D Office */}
            <div className="ko-cmd-dock">
              {(missionRunning || latestMission?.status === 'selesai') && latestMission && (
                <div className="ko-cmd-status">
                  <span>
                    {missionRunning ? (
                      <>
                        ⚡ <b>{leader.nama}</b>:{' '}
                        {latestMission.status === 'menganalisis'
                          ? 'Memilih agen yang tepat…'
                          : latestMission.status === 'mendelegasikan'
                            ? `Membagi tugas ke ${latestMission.delegasi.map((x) => x.agentName).join(', ')}…`
                            : 'Merangkum laporan akhir…'}
                      </>
                    ) : (
                      <>
                        ✓ Laporan dari <b>{leader.nama}</b> siap dibaca!
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    className="st-btn st-btn-save"
                    onClick={() => {
                      setActiveMissionId(latestMission.id);
                      setFullOffice(false);
                      setActiveTab('komando');
                    }}
                  >
                    Buka Hasil Lengkap ➔
                  </button>
                </div>
              )}

              <form
                className="ko-cmd-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!quickCmd.trim() || missionRunning) return;
                  void handleSubmitCommand(quickCmd.trim());
                  setQuickCmd('');
                }}
              >
                <span>{leader.ikon ?? '👔'}</span>
                <input
                  type="text"
                  aria-label={`Kirim perintah ke ${leader.nama}`}
                  placeholder={`Perintah ke ${leader.nama}… (mis. Cek penjualan & buat ide promo besok)`}
                  value={quickCmd}
                  onChange={(e) => setQuickCmd(e.target.value)}
                />
                <button type="submit" disabled={missionRunning || !quickCmd.trim()}>
                  {missionRunning ? 'Bekerja…' : 'Kirim'}
                </button>
              </form>
            </div>

            {open && (
              <div className="ko-sheet" role="dialog" aria-label={open.agen.nama} onClick={() => setOpen(null)}>
                <div className="ko-sheet-in" onClick={(e) => e.stopPropagation()}>
                  <h3>
                    {(open.agen as AgentProfile).ikon ?? '🤖'} {open.agen.nama} <small>{open.agen.tugas}</small>
                  </h3>
                  <p>
                    Sekarang: <b>{open.doing.label}</b>
                  </p>
                  {open.bubble && <p className="ko-sheet-sum">{open.bubble}</p>}
                  {open.urgent.length > 0 && <p className="ko-sheet-urgent">⚠ {open.urgent.join(' · ')}</p>}
                  {open.waiting.length > 0 && (
                    <ul>
                      {open.waiting.map((w, i) => (
                        <li key={i}>⏳ {w}</li>
                      ))}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    {open.desk.key === 'pemimpin' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(null);
                          setFullOffice(false);
                          setActiveTab('komando');
                        }}
                      >
                        Buka Ruang Komando
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(null);
                          setFullOffice(false);
                          setActiveTab('agents');
                        }}
                      >
                        Edit di Studio Agen
                      </button>
                    )}
                    <button type="button" style={{ background: '#6b7280' }} onClick={() => setOpen(null)}>
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Ruang Komando Pemimpin */}
        {activeTab === 'komando' && (
          <CommandCenter
            leader={leader}
            staffCount={agents.length}
            apiSettings={apiSettings}
            missions={missions}
            activeMissionId={activeMissionId}
            isRunning={missionRunning}
            onSelectMission={setActiveMissionId}
            onSubmitCommand={(cmd) => void handleSubmitCommand(cmd)}
            onClearHistory={() => persistMissions([])}
            onGoToOffice={() => setActiveTab('kantor')}
            onGoToApi={() => setActiveTab('api')}
          />
        )}

        {/* Studio Kelola Agent */}
        {activeTab === 'agents' && (
          <AgentManager
            leader={leader}
            agents={agents}
            apiSettings={apiSettings}
            onSaveLeader={saveLeader}
            onAddAgent={handleAddAgent}
            onUpdateAgent={handleUpdateAgent}
            onDeleteAgent={handleDeleteAgent}
            onResetAgents={handleResetAgents}
            onGoToOffice={() => setActiveTab('kantor')}
          />
        )}

        {/* Hasil Kerja & Laporan */}
        {activeTab === 'laporan' && (
          <ReportsView
            agents={allOfficeAgents}
            laporan={laporan}
            onApproveWaiting={handleApproveWaiting}
            onRejectWaiting={handleApproveWaiting}
            onResolveUrgent={handleResolveUrgent}
            onUpdateRingkasan={handleUpdateRingkasan}
            onGoToOffice={() => setActiveTab('kantor')}
          />
        )}

        {/* Mission Board */}
        {activeTab === 'mission' && (
          <MissionBoardView
            agents={allOfficeAgents}
            laporan={laporan}
            onGoToOffice={() => setActiveTab('kantor')}
          />
        )}

        {/* AI & API Key Settings */}
        {activeTab === 'api' && (
          <ApiSettingsView
            settings={apiSettings}
            onSaveSettings={saveApi}
          />
        )}
      </main>
    </div>
  );
}

const SLEEP_SPOT_LABELS = [
  'tidur pulas di Sofa Utara Hub',
  'tidur pulas di Sofa Selatan Hub',
  'tidur bersender bareng di Bean Bag',
  'tidur jadi sandaran teman di Bean Bag',
  'tidur bersender bareng di Bean Bag',
  'tidur di matras lantai Hub',
  'tidur meringkuk di karpet Hub',
  'tidur di matras dekat Pantry',
  'ketiduran di meja Kantin',
  'tidur pulas di Sofa Teras Lounge',
  'ketiduran di meja Kantin',
] as const;

function Tag({
  d,
  index,
  spot,
  isLive,
  inMeeting = false,
  bubbleMode,
  idle,
  refFn,
  onOpen,
}: {
  d: DeskState;
  index: number;
  spot: boolean;
  isLive: boolean;
  inMeeting?: boolean;
  bubbleMode: 'aktif' | 'ringkas' | 'mati';
  idle: IdleSpot | null;
  refFn: (el: HTMLElement | null) => void;
  onOpen: () => void;
}) {
  const a = d.doing.activity;
  const isSleeping = !inMeeting && a === 'pulang';
  const sleepLabel = SLEEP_SPOT_LABELS[index % SLEEP_SPOT_LABELS.length]!;
  const label = inMeeting
    ? d.desk.key === 'pemimpin'
      ? 'memimpin rapat & presentasi tim'
      : 'diskusi bareng di Ruang Meeting'
    : isSleeping
      ? sleepLabel
      : a === 'istirahat'
        ? idle === 'game'
          ? 'main game bareng di Hub'
          : idle === 'kantin'
            ? 'makan siang di Kantin'
            : idle === 'kopi'
              ? 'seduh kopi di Pantry'
              : idle === 'sofa'
                ? 'cerita santai di sofa'
                : 'istirahat siang'
        : idle
          ? IDLE_LABEL[idle]
          : d.doing.label;
  const isLeader = d.desk.key === 'pemimpin';
  const hasUrgent = !isSleeping && !inMeeting && d.urgent.length > 0;

  // Real-time bubble visibility: live missions always show; meeting & sleeping modes spotlight cleanly.
  const showBubble =
    bubbleMode !== 'mati' &&
    (isLive || (bubbleMode === 'aktif' && spot && (inMeeting || isSleeping || Boolean(d.bubble) || ['kerja', 'laporan', 'belajar'].includes(a))));

  const statusMeta = isLive
    ? a === 'laporan'
      ? { badge: '✓ SETOR HASIL', tone: 'done' }
      : { badge: '⚡ LIVE', tone: 'live' }
    : inMeeting
      ? { badge: isLeader ? '📊 PRESENTASI TIM' : '📊 MEETING TIM', tone: 'done' }
      : isSleeping
        ? { badge: '💤 MODE TIDUR', tone: 'sleep' }
        : hasUrgent
          ? { badge: '⚠ MENDESAK', tone: 'urgent' }
          : a === 'kerja'
            ? { badge: '⚡ BEKERJA', tone: 'work' }
            : a === 'laporan'
              ? { badge: '📄 LAPORAN', tone: 'done' }
              : a === 'belajar'
                ? { badge: '📖 EVALUASI', tone: 'learn' }
                : a === 'istirahat'
                  ? { badge: '☕ ISTIRAHAT', tone: 'rest' }
                  : { badge: '● SIAGA', tone: 'idle' };

  const bubbleText = isLive
    ? d.bubble ?? d.doing.label
    : inMeeting
      ? isLeader
        ? 'Memaparkan target hari ini & sinkronisasi progres seluruh divisi di depan tim!'
        : `Melaporkan progres divisi & mencatat poin arahan dari Pemimpin.`
      : isSleeping
        ? `Zzz… ${sleepLabel} (kirim perintah kapan aja buat bangunin!)`
        : hasUrgent
          ? d.urgent[0]!
          : a === 'kerja' || a === 'laporan' || a === 'belajar'
            ? d.doing.label.charAt(0).toUpperCase() + d.doing.label.slice(1)
            : d.bubble ?? label;

  const think =
    bubbleMode === 'mati'
      ? null
      : inMeeting
        ? '📊'
        : isSleeping
          ? '💤'
          : a === 'kerja'
            ? '⚡'
            : a === 'laporan'
              ? '📄'
              : a === 'belajar'
                ? '📖'
                : a === 'istirahat'
                  ? idle === 'game'
                    ? '🎮'
                    : idle === 'kantin'
                      ? '🍱'
                      : idle === 'sofa'
                        ? '💬'
                        : '☕'
                  : idle === 'game'
                    ? '🎮'
                    : idle === 'sofa'
                      ? '💬'
                      : idle === 'kopi'
                        ? '☕'
                        : idle === 'kantin'
                          ? '🍱'
                          : idle === 'meeting'
                            ? '📊'
                            : idle === 'print'
                              ? '🖨️'
                              : idle === 'arsip'
                                ? '📦'
                                : idle === 'toilet'
                                  ? '🧼'
                                  : idle === 'papan'
                                    ? '📌'
                                    : null;

  return (
    <div className="ko-tag" ref={refFn} data-act={a} data-live={isLive || undefined} style={{ ['--agent' as string]: d.desk.color }}>
      <div className="ko-tag-in">
        {showBubble && (
          <div className="ko-bubble" data-tone={statusMeta.tone}>
            <span className="ko-bubble-head">
              {isLive && <i className="ko-live-dot" />}
              {statusMeta.badge}
            </span>
            <p className="ko-bubble-text">{bubbleText}</p>
          </div>
        )}
        {think && !showBubble && <span className={`ko-think ${isSleeping ? 'ko-zzz' : ''}`}>{think}</span>}
        <div className="ko-tag-row">
          <button type="button" className="ko-name" onClick={onOpen} title={`${d.agen.nama} — ${label}`}>
            <span className="ko-dot" />
            {isLeader && '👔 '}
            {d.agen.nama}
          </button>
          {d.waiting.length > 0 && (
            <button type="button" className="ko-bang" onClick={onOpen} aria-label={`${d.waiting.length} butir menunggu keputusan`}>
              !
            </button>
          )}
          {d.urgent.length > 0 && <span className="ko-urgent">⚠</span>}
        </div>
      </div>
    </div>
  );
}
