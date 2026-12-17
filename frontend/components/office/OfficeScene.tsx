"use client";

import { useEffect, useRef } from 'react';
import {
  AmbientLight,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  type Material,
  type BufferGeometry,
  OrthographicCamera,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type RoomKey } from './config';
import { animateChibi, buildChibiCharacter, type ChibiAction, type ChibiRig } from './character';
import { buildFuturisticOffice, FLOORPLAN } from './officeModel';
import { buatKitGaya } from './gaya';
import type { Peran } from './gaya/alat';

type AgentKey = string;
import { type DeskState, type IdleSpot, type TimePhase } from './office';

/*
 * Kantor AI 3D (Three.js). Bentuk dan bahan datang dari gaya aktif (src/gaya/<id>.ts, `gaya`); tanpa model 3D, tekstur dari
 * kanvas, supaya ringan di HP. Label dan gelembung adalah HTML
 * di atas kanvas (`anchors`); komponen ini hanya memindahkannya tiap frame. `manual` (rekam): tanpa loop, halaman menggambar
 * frame t lewat `drive.current(t)`.
 */

export type CameraMode = 'bebas' | 'otomatis';

export interface FocusPoint {
  x: number;
  z: number;
  zoom?: number;
  yaw?: number;
  pitch?: number;
  tick: number;
}

export interface SceneProps {
  desks: readonly DeskState[];
  night: boolean;
  phase?: TimePhase;
  allHandsMeeting?: boolean;
  cameraMode?: CameraMode;
  onCameraModeChange?: (mode: CameraMode) => void;
  onSelectAgent?: (key: string) => void;
  liveKeys?: readonly string[];
  resetCamTick?: number;
  boardCount: number;
  anchors: React.RefObject<Map<AgentKey, HTMLElement>>;
  boardAnchor: React.RefObject<HTMLElement | null>;
  /** Bigger, slowly orbiting, agents walking, lamps at night: the full-screen office. */
  cinematic?: boolean;
  /** Embedded preview mode (landing page): preserves page wheel scroll and disables global keyboard capture. */
  embedded?: boolean;
  /** Allows mouse-wheel zoom in/out even when embedded (e.g., Explore Workspace 3D box). */
  allowWheelZoom?: boolean;
  /** Wide gentle isometric sway without jarring close-up cuts (used in Hero showcase). */
  gentleOrbit?: boolean;
  /** External zoom multiplier controlled by parent HUD buttons (e.g. + / - in Explore). */
  externalZoom?: number;
  /** Called when zoom changes via mouse wheel so parent HUD controls stay in sync. */
  onZoomChange?: (zoom: number) => void;
  /** Smoothly pans & zooms the camera to a target room/spot when tick changes. */
  focusPoint?: FocusPoint | null;
  manual?: boolean;
  driveRef?: React.RefObject<((t: number) => void) | null>;
  onReady?: () => void;
  onFail?: () => void;
  /** Id gaya 3D (src/gaya). Ganti = scene dibangun ulang. */
  gaya?: string;
}

const RING_N = FLOORPLAN.ringN;
const RING_S = FLOORPLAN.ringS;
const RING_W = FLOORPLAN.ringW;
const RING_E = FLOORPLAN.ringE;

/** Spot tidur malam saat jam pulang: semua agen stay & tidur pulas di Central Social Hub + Teras Lounge! */
const SLEEP_SPOTS: readonly {
  x: number;
  z: number;
  y: number;
  rot: number;
  action: ChibiAction;
  labelY: number;
}[] = [
  { x: 0.48, z: -0.86, y: 0.32, rot: Math.PI / 2, action: 'sleepLay', labelY: 1.48 },    // Sofa Utara Hub (kaki & badan menempel empuk)
  { x: 0.62, z: 2.86, y: 0.32, rot: -Math.PI / 2, action: 'sleepLay', labelY: 1.48 },    // Sofa Selatan Hub
  { x: -2.68, z: 0.16, y: 0.02, rot: Math.PI / 2, action: 'sleepLeanL', labelY: 1.9 },   // Bean Bag Pink (bersender lembut tanpa menjepit!)
  { x: -2.62, z: 1.0, y: 0.06, rot: Math.PI / 2, action: 'sleepSit', labelY: 1.98 },     // Bean Bag Biru (wajah tetap terlihat jelas!)
  { x: -2.68, z: 1.84, y: 0.02, rot: Math.PI / 2, action: 'sleepLeanR', labelY: 1.9 },   // Bean Bag Kuning (bersender lembut tanpa menjepit!)
  { x: -0.95, z: -0.05, y: 0.06, rot: 0.12, action: 'sleepLay', labelY: 1.18 },          // Matras Lantai Hub 1
  { x: -0.95, z: 2.05, y: 0.06, rot: -0.15, action: 'sleepCurl', labelY: 1.18 },         // Matras Lantai Hub 2
  { x: 2.95, z: 0.45, y: 0.06, rot: 0.35, action: 'sleepCurl', labelY: 1.18 },           // Matras Lantai Hub 3
  { x: 7.36, z: 8.28, y: 0.32, rot: Math.PI / 2, action: 'sleepLay', labelY: 1.48 },     // Sofa Teras Lounge (Balas Chat / index 8)
  { x: 3.5, z: 2.9, y: 0.0, rot: 0, action: 'sleepDesk', labelY: 1.65 },                 // Ketiduran di Meja Kantin 1 (duduk pas di stool!)
  { x: 4.4, z: 2.9, y: 0.0, rot: 0, action: 'sleepDesk', labelY: 1.65 },                 // Ketiduran di Meja Kantin 2
];

/** 9 Kursi Rapat berjarak lega (1.3m) + Podium Pemimpin di ujung Barat menghadap seluruh tim & Layar TV! */
const MEETING_LEADER_SPOT = { x: -4.75, z: 9.55, rot: -Math.PI / 2 };
const MEETING_STAFF_SEATS: readonly { x: number; z: number; rot: number }[] = [
  { x: -3.05, z: 8.4, rot: Math.PI },
  { x: -1.75, z: 8.4, rot: Math.PI },
  { x: -0.45, z: 8.4, rot: Math.PI },
  { x: 0.85, z: 8.4, rot: Math.PI },
  { x: -3.05, z: 10.7, rot: 0 },
  { x: -1.75, z: 10.7, rot: 0 },
  { x: -0.45, z: 10.7, rot: 0 },
  { x: 0.85, z: 10.7, rot: 0 },
  { x: 1.76, z: 9.55, rot: Math.PI / 2 },
];

interface Actor {
  key: AgentKey;
  rig: ChibiRig;
  root: Group;
  screen: Mesh;
  deskTop: Mesh;
  book: Mesh;
  lamp: Mesh;
  light: PointLight | null;
  seat: Vector3;
  seatRot: number;
  label: Vector3;
  phase: number;
  index: number;
  wasDeskBound: boolean;
  walkBackPath: [number, number][] | null;
  walkBackStartT: number;
  walkBackDur: number;
}

export default function OfficeScene({
  desks,
  night,
  phase,
  allHandsMeeting = false,
  cameraMode = 'bebas',
  onCameraModeChange,
  onSelectAgent,
  liveKeys = [],
  resetCamTick = 0,
  boardCount,
  anchors,
  boardAnchor,
  cinematic,
  embedded = false,
  allowWheelZoom = false,
  gentleOrbit = false,
  externalZoom,
  onZoomChange,
  focusPoint = null,
  manual,
  driveRef,
  onReady,
  onFail,
  gaya,
}: SceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({
    desks,
    night,
    phase: phase ?? (night ? 'malam' : 'pagi'),
    allHandsMeeting,
    cameraMode,
    onCameraModeChange,
    onSelectAgent,
    liveKeys,
    resetCamTick,
    boardCount,
    externalZoom,
    onZoomChange,
    focusPoint,
    dirty: true,
  });
  useEffect(() => {
    live.current = {
      desks,
      night,
      phase: phase ?? (night ? 'malam' : 'pagi'),
      allHandsMeeting,
      cameraMode,
      onCameraModeChange,
      onSelectAgent,
      liveKeys,
      resetCamTick,
      boardCount,
      externalZoom,
      onZoomChange,
      focusPoint,
      dirty: true,
    };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let initRaf = 0;
    let cleanupScene: (() => void) | undefined;

    const startScene = (): (() => void) | undefined => {
      let renderer: WebGLRenderer;
      const touch = window.matchMedia('(pointer: coarse)').matches;
      try {
        renderer = new WebGLRenderer({ antialias: !touch || !!manual, alpha: true, powerPreference: manual ? 'high-performance' : 'low-power', preserveDrawingBuffer: !!manual });
      } catch {
        onFail?.();
        window.dispatchEvent(new CustomEvent('nova:3d-ready'));
        return undefined;
      }
    renderer.setPixelRatio(
      manual
        ? 1
        : Math.min(window.devicePixelRatio || 1, embedded ? 1.25 : touch ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !touch && !embedded;
    renderer.shadowMap.type = PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');

    const scene = new Scene();
    const K = buatKitGaya(gaya);
    const kantor = new Group();
    scene.add(kantor);
    const camera = new OrthographicCamera(-14, 14, 9, -9, 0.1, 120);
    const target = new Vector3(0.0, 0.9, 0.2);

    // Architectural studio lighting (cool window key light + soft neutral fill + shadows)
    const hemi = new HemisphereLight('#d8e6ff', '#1a2030', 1.25);
    const sun = new DirectionalLight('#dcebff', 1.65);
    sun.position.set(-14, 20, 12);
    if (!touch && !embedded) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 70;
      sun.shadow.camera.left = -19;
      sun.shadow.camera.right = 19;
      sun.shadow.camera.top = 16;
      sun.shadow.camera.bottom = -16;
      sun.shadow.bias = -0.0005;
    }
    const rim = new DirectionalLight('#90b8ff', 0.55);
    rim.position.set(12, 9, -10);
    const amb = new AmbientLight('#c9d8f0', 0.32);
    scene.add(hemi, sun, rim, amb);

    const disposables: { dispose(): void }[] = [];
    const track = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
    const geo = <T extends BufferGeometry>(g: T) => track(g);
    const std = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => track(new MeshStandardMaterial(p));
    const mat = (color: string, peran: Peran, emissive?: string) => K.bahan(color, peran, emissive);
    const peranDari = (m: Material) => (m.userData.peran ?? 'kayu') as Peran;
    const add = (mesh: Mesh, x: number, y: number, z: number, parent: Scene | Group | Mesh = kantor) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, parent?: Group) => add(new Mesh(K.kotak(w, h, d, peranDari(m)), m), x, y, z, parent);
    const cyl = (rt: number, rb: number, h: number, m: Material) => new Mesh(K.tabung(rt, rb, h, peranDari(m)), m);
    const ball = (r: number, m: Material, kubah = false) => new Mesh(K.bola(r, peranDari(m), kubah), m);

    const trimM = std({ color: '#1b202e', roughness: 0.35, metalness: 0.55 });

    // ---------- 1. Futuristic Dynamic Multi-Room Office Floorplan ----------
    const office = buildFuturisticOffice({
      parent: kantor,
      enableLights: !!cinematic && !touch,
      track,
    });
    const notes = office.notes;
    const naik = 0;

    // ---------- 2. Sleek Nova-style Desks & Modular Chibi Agents ----------
    const legM = std({ color: '#7d8a9e', roughness: 0.25, metalness: 0.78 });
    const drawerM = std({ color: '#1e2330', roughness: 0.45, metalness: 0.35 });
    const deskGlassM = std({ color: '#bae6fd', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.14, depthWrite: false });
    const chairM = std({ color: '#222736', roughness: 0.55, metalness: 0.25 });
    const execChairM = std({ color: '#171c28', roughness: 0.4, metalness: 0.35 });
    const shadowM = track(new MeshBasicMaterial({ color: '#080b14', transparent: true, opacity: 0.18, depthWrite: false }));
    const nightLights = !!cinematic && !touch;
    const actors: Actor[] = desks.map((d, i) => {
      const { x, z } = d.desk;
      const rot = d.agen.rot ?? 0;
      const isLeader = d.desk.key === 'pemimpin';
      const roleKey = d.desk.key;

      // Workstation group rotated by `rot` so desk, monitor, props & chair align cleanly
      const ws = new Group();
      ws.position.set(x, 0, z);
      ws.rotation.y = rot;
      kantor.add(ws);

      // Sleek matte architectural tabletop (atau Meja Eksekutif Walnut + Emas khusus Pemimpin!)
      const goldM = std({ color: '#e5b94c', emissive: '#7a5208', emissiveIntensity: 0.22, roughness: 0.3, metalness: 0.78 });
      const deskTopMat = std({
        color: isLeader ? '#3e2c22' : '#b7c1d0',
        roughness: isLeader ? 0.58 : 0.65,
        metalness: isLeader ? 0.1 : 0.06,
      });
      const deskTop = isLeader
        ? box(2.1, 0.08, 0.94, deskTopMat, 0, 0.78, 0, ws)
        : box(1.42, 0.065, 0.78, deskTopMat, 0, 0.78, 0, ws);
      if (isLeader) {
        // Executive dark walnut modesty panel + brushed brass inlay + dual drawer pedestals + black leather blotter
        const walnutM = std({ color: '#2b2019', roughness: 0.6, metalness: 0.08 });
        box(2.14, 0.025, 0.98, goldM, 0, 0.74, 0, ws);
        box(1.94, 0.72, 0.08, walnutM, 0, 0.36, -0.4, ws);
        box(1.78, 0.032, 0.025, goldM, 0, 0.54, -0.445, ws);
        box(1.78, 0.024, 0.025, goldM, 0, 0.22, -0.445, ws);
        for (const px of [-0.82, 0.82]) {
          box(0.4, 0.72, 0.82, walnutM, px, 0.36, 0, ws);
          box(0.24, 0.022, 0.03, goldM, px, 0.56, 0.415, ws);
          box(0.24, 0.022, 0.03, goldM, px, 0.34, 0.415, ws);
        }
        // Black leather desk blotter pad in center
        box(0.88, 0.014, 0.5, execChairM, 0, 0.828, 0.1, ws);
      } else {
        // Dark drawer pedestal on left side of desk (like Nova!)
        box(0.36, 0.72, 0.66, drawerM, -0.48, 0.36, -0.02, ws);
        box(0.22, 0.02, 0.03, legM, -0.48, 0.56, 0.32, ws);
        box(0.22, 0.02, 0.03, legM, -0.48, 0.34, 0.32, ws);
        // Sleek chrome right leg frame
        box(0.05, 0.74, 0.05, legM, 0.64, 0.37, -0.32, ws);
        box(0.05, 0.74, 0.05, legM, 0.64, 0.37, 0.32, ws);
        box(0.05, 0.05, 0.66, legM, 0.64, 0.04, 0, ws);
        // Sleek low frosted glass screen + tiny chrome clips along far edge of desk
        const dGlass = box(1.32, 0.26, 0.018, deskGlassM, 0, 0.94, -0.36, ws);
        dGlass.castShadow = false;
        box(0.05, 0.04, 0.04, legM, -0.52, 0.825, -0.36, ws);
        box(0.05, 0.04, 0.04, legM, 0.52, 0.825, -0.36, ws);
      }
      // Sleek dark monitor + glowing screen (ultra-wide untuk Pemimpin!)
      box(isLeader ? 0.82 : 0.68, 0.44, 0.04, trimM, -0.04, 1.12, -0.2, ws);
      const screen = box(isLeader ? 0.76 : 0.62, 0.37, 0.01, mat('#151c2e', 'layar', '#000000'), -0.04, 1.12, -0.175, ws);
      box(0.06, 0.16, 0.06, isLeader ? goldM : legM, -0.04, 0.9, -0.2, ws);
      box(0.26, 0.02, 0.14, isLeader ? goldM : legM, -0.04, 0.82, -0.2, ws);

      // Properti meja khas per peran katalog
      if (isLeader) {
        const subMon = box(0.42, 0.28, 0.035, trimM, 0.58, 1.03, -0.1, ws);
        subMon.rotation.set(0, -0.45, 0);
        // Golden CEO nameplate facing visitors + mini brass desk emblem
        box(0.52, 0.095, 0.065, goldM, 0, 0.865, -0.36, ws);
        add(cyl(0.06, 0.075, 0.03, goldM), -0.78, 0.835, -0.28, ws);
        add(cyl(0.015, 0.015, 0.24, goldM), -0.78, 0.96, -0.28, ws);
        box(0.14, 0.09, 0.012, mat('#10b981', 'catatan', '#059669'), -0.71, 1.03, -0.28, ws);
      } else if (roleKey === 'kasir') {
        box(0.28, 0.16, 0.24, std({ color: '#334155', roughness: 0.35, metalness: 0.45 }), 0.44, 0.89, -0.1, ws);
        box(0.08, 0.14, 0.02, mat('#ffffff', 'kertas'), 0.44, 1.01, -0.14, ws);
      } else if (roleKey === 'akuntan') {
        box(0.24, 0.04, 0.3, mat('#e9a825', 'buku'), 0.45, 0.835, -0.08, ws);
        box(0.22, 0.04, 0.28, mat('#2a9d8f', 'buku'), 0.45, 0.875, -0.08, ws).rotation.y = 0.08;
        box(0.14, 0.025, 0.18, trimM, -0.45, 0.83, 0.1, ws);
      } else if (roleKey === 'gudang') {
        box(0.36, 0.32, 0.36, std({ color: '#c48f5a', roughness: 0.8 }), 0.92, 0.16, -0.08, ws);
        box(0.37, 0.04, 0.08, mat('#e8d5b7', 'kertas'), 0.92, 0.33, -0.08, ws);
        box(0.28, 0.24, 0.28, std({ color: '#d19c66', roughness: 0.8 }), 0.92, 0.44, -0.08, ws).rotation.y = 0.22;
      } else if (roleKey === 'penjadwal') {
        box(0.18, 0.18, 0.08, mat('#ffffff', 'kertas'), 0.45, 0.9, -0.12, ws).rotation.y = -0.25;
        box(0.18, 0.04, 0.085, mat('#0ea5a4', 'catatan'), 0.45, 0.97, -0.12, ws).rotation.y = -0.25;
        box(0.09, 0.02, 0.09, mat('#ffd166', 'catatan'), -0.45, 0.825, 0.12, ws);
      } else if (roleKey === 'copywriter') {
        box(0.28, 0.02, 0.22, trimM, 0.42, 0.825, 0.04, ws).rotation.y = -0.18;
        box(0.22, 0.022, 0.16, mat('#ec4899', 'layar', '#9d174d'), 0.42, 0.828, 0.04, ws).rotation.y = -0.18;
      } else if (roleKey === 'promo') {
        box(0.22, 0.22, 0.03, mat('#f43f5e', 'catatan', '#be123c'), 0.46, 0.93, -0.14, ws).rotation.y = -0.3;
        box(0.14, 0.05, 0.035, mat('#ffd166', 'catatan'), 0.46, 0.93, -0.13, ws).rotation.y = -0.3;
      } else if (roleKey === 'balas_chat') {
        const subChat = box(0.28, 0.22, 0.03, trimM, 0.44, 0.97, -0.1, ws);
        subChat.rotation.set(0, -0.45, 0);
        box(0.09, 0.15, 0.02, mat('#3a86ff', 'layar', '#1d4ed8'), -0.45, 0.89, 0.08, ws).rotation.x = -0.25;
      } else if (roleKey === 'analis') {
        const subMon = box(0.38, 0.28, 0.04, trimM, 0.45, 1.02, -0.12, ws);
        subMon.rotation.set(0, -0.45, 0);
        box(0.04, 0.08, 0.04, mat('#3a86ff', 'catatan', '#1d4ed8'), 0.36, 0.855, 0.12, ws);
        box(0.04, 0.13, 0.04, mat('#10b981', 'catatan', '#047857'), 0.42, 0.88, 0.12, ws);
        box(0.04, 0.18, 0.04, mat('#7c3aed', 'catatan', '#5b21b6'), 0.48, 0.905, 0.12, ws);
      }

      box(0.5, 0.018, 0.17, trimM, -0.05, 0.822, 0.08, ws);
      add(cyl(0.055, 0.048, 0.11, mat(d.desk.color, 'pot')), 0.54, 0.87, 0.2, ws);
      const book = box(0.32, 0.055, 0.24, mat('#f43f5e', 'buku'), 0.32, 0.85, 0.12, ws);
      const lamp = add(ball(0.085, mat('#dbeafe', 'lampu', '#93c5fd')), -0.52, 1.08, -0.15, ws);
      box(0.035, 0.26, 0.035, legM, -0.52, 0.95, -0.15, ws);
      let light: PointLight | null = null;
      if (nightLights) {
        light = new PointLight('#93c5fd', 0, 4.5, 1.6);
        light.position.set(x - 0.3, 1.5, z + 0.2);
        kantor.add(light);
      }

      // Modern ergonomic swivel chair (atau Kursi Direksi High-Back Kulit + Aksen Emas khusus Pemimpin!)
      const cMat = isLeader ? execChairM : chairM;
      const chairZ = isLeader ? 0.84 : 0.75;
      box(isLeader ? 0.64 : 0.54, isLeader ? 0.09 : 0.075, isLeader ? 0.58 : 0.54, cMat, 0, 0.49, chairZ, ws);
      box(isLeader ? 0.6 : 0.52, isLeader ? 0.96 : 0.62, 0.085, cMat, 0, isLeader ? 0.98 : 0.83, chairZ + 0.27, ws);
      if (isLeader) {
        // Executive headrest bolster + brass trim
        box(0.42, 0.16, 0.11, cMat, 0, 1.48, chairZ + 0.24, ws);
        box(0.62, 0.03, 0.095, goldM, 0, 1.42, chairZ + 0.27, ws);
      }
      box(0.06, 0.06, 0.44, isLeader ? goldM : cMat, isLeader ? -0.32 : -0.27, 0.68, chairZ + 0.03, ws);
      box(0.06, 0.06, 0.44, isLeader ? goldM : cMat, isLeader ? 0.32 : 0.27, 0.68, chairZ + 0.03, ws);
      box(0.06, 0.42, 0.06, isLeader ? goldM : legM, 0, 0.26, chairZ, ws);
      // Caster base cross
      box(0.5, 0.035, 0.05, isLeader ? goldM : trimM, 0, 0.04, chairZ, ws);
      box(0.05, 0.035, 0.5, isLeader ? goldM : trimM, 0, 0.04, chairZ, ws);
      const sh = add(new Mesh(geo(new CircleGeometry(isLeader ? 1.05 : 0.75, 24)), shadowM), 0, 0.008, 0, ws);
      sh.castShadow = false;
      sh.rotation.x = -Math.PI / 2;

      const seatDist = isLeader ? 0.78 : 0.68;
      const seat = new Vector3(x + Math.sin(rot) * seatDist, 0, z + Math.cos(rot) * seatDist);
      const rig = buildChibiCharacter({
        key: d.desk.key,
        index: i,
        shirtColor: d.desk.color,
        tampilan: d.agen.tampilan,
        track,
      });
      rig.root.traverse((obj) => {
        if (obj instanceof Mesh && obj !== rig.shadow && obj !== rig.statusRing) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      rig.root.position.copy(seat);
      rig.root.rotation.y = rot;
      kantor.add(rig.root);
      return {
        key: d.desk.key,
        rig,
        root: rig.root,
        screen,
        deskTop,
        book,
        lamp,
        light,
        seat,
        seatRot: rot,
        label: new Vector3(),
        phase: i * 1.7,
        index: i,
        wasDeskBound: true,
        walkBackPath: null,
        walkBackStartT: 0,
        walkBackDur: 0,
      };
    });

    // ---------- camera ----------
    let portrait = false;
    let lastW = 0;
    let lastH = 0;
    let resizeTimer = 0;

    const applyRendererSize = (w: number, h: number) => {
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setSize(w, h, false);
      live.current.dirty = true;
      if (manual || reduce) redraw?.();
    };

    const fit = (immediate = false) => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      const aspect = w / h;
      // Portrait mobile screen: frame the entire isometric floorplan cleanly without clipping East/West wings
      portrait = !!cinematic && aspect < 0.82;
      let halfW = embedded
        ? gentleOrbit
          ? 15.0
          : 15.2
        : cinematic
          ? portrait
            ? 12.2
            : 14.0
          : 14.5;
      let halfH = halfW / aspect;
      const minH = embedded
        ? gentleOrbit
          ? 10.6
          : 10.4
        : cinematic
          ? portrait
            ? 7.2
            : 8.6
          : 9.0;
      if (halfH < minH) {
        halfH = minH;
        halfW = halfH * aspect;
      }
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.updateProjectionMatrix();
      live.current.dirty = true;

      if (immediate || manual) {
        applyRendererSize(w, h);
      } else {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          applyRendererSize(el.clientWidth || 1, el.clientHeight || 1);
        }, 180);
      }
    };
    let redraw: (() => void) | null = null;
    const reduce = !manual && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    fit(true);
    const ro = new ResizeObserver(() => fit(false));
    ro.observe(el);
    // The director (cinematic): a wide shot, then close-ups that glide from agent to agent, every SHOT seconds.
    const SHOT = 3.2;
    const home = target.clone();
    const shotAim = (i: number, out: Vector3): number => {
      const liveActors = actors.filter(
        (x) => x.root.visible && live.current.liveKeys.includes(x.key)
      );
      if (liveActors.length > 0) {
        const pick = liveActors[Math.abs(i) % liveActors.length]!;
        out.set(pick.root.position.x, 1.1 + naik, pick.root.position.z);
        return portrait ? 1.65 : 1.52;
      }
      if (i < 0 || i % 3 === 0 || !actors.length) {
        out.copy(home);
        return 1.02;
      }
      const shown = actors.filter((x) => x.root.visible);
      const pick = (shown.length ? shown : actors)[(i * 2 + Math.floor(i / 3)) % (shown.length || actors.length)]!;
      out.set(pick.root.position.x, 1.1 + naik, pick.root.position.z);
      return portrait ? 1.7 : 1.6;
    };
    const aimA = new Vector3();
    const aimB = new Vector3();
    const look = new Vector3();
    // Interactive free-roam orbit, vertical tilt, pan (right/middle/Shift-drag + WASD/Arrow keys) & zoom
    const defaultYaw = Math.PI / 4;
    const defaultPitch = 0.64;
    const defaultZoom = embedded ? 1.0 : 1.04;
    let targetYaw = defaultYaw;
    let curYaw = defaultYaw;
    let targetPitch = defaultPitch;
    let curPitch = defaultPitch;
    let targetZoom = defaultZoom;
    let curZoom = defaultZoom;
    let panX = 0;
    let panZ = 0;
    let curPanX = 0;
    let curPanZ = 0;
    let lastResetTick = live.current.resetCamTick;
    let lastFocusTick = live.current.focusPoint?.tick ?? -1;
    let lastExternalZoom = live.current.externalZoom;
    let dragging = false;
    let dragMode: 'orbit' | 'pan' = 'orbit';
    let dragX = 0;
    let dragY = 0;
    let movedDist = 0;
    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    let pinchMidX = 0;
    let pinchMidY = 0;
    const keysDown = new Set<string>();
    const dom = renderer.domElement;
    dom.style.cursor = manual ? 'default' : 'grab';
    dom.style.touchAction = manual || embedded ? 'pan-y' : 'none';
    const raycaster = new Raycaster();
    const pointerNdc = new Vector2();
    const hitAgentAt = (clientX: number, clientY: number): Actor | null => {
      const rect = dom.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const roots = actors.filter((a) => a.root.visible).map((a) => a.root);
      const hits = raycaster.intersectObjects(roots, true);
      for (const h of hits) {
        const key = h.object.userData?.agentKey as string | undefined;
        if (key) return actors.find((a) => a.key === key) ?? null;
      }
      return null;
    };

    const switchToFreeFromCurrent = () => {
      if (live.current.cameraMode !== 'bebas') {
        targetYaw = curYaw;
        targetPitch = curPitch;
        targetZoom = curZoom;
        panX = curPanX;
        panZ = curPanZ;
        live.current.onCameraModeChange?.('bebas');
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (manual) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dom.setPointerCapture?.(e.pointerId);

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        pinchDist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
        pinchMidX = (pts[0]!.x + pts[1]!.x) / 2;
        pinchMidY = (pts[0]!.y + pts[1]!.y) / 2;
        movedDist = 99;
        return;
      }

      dragging = true;
      dragMode = e.button === 1 || e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
      dragX = e.clientX;
      dragY = e.clientY;
      movedDist = 0;
      dom.style.cursor = 'grabbing';
    };
    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const nextDist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
        const nextMidX = (pts[0]!.x + pts[1]!.x) / 2;
        const nextMidY = (pts[0]!.y + pts[1]!.y) / 2;
        switchToFreeFromCurrent();
        if (pinchDist > 8 && nextDist > 8) {
          const ratio = nextDist / pinchDist;
          targetZoom = Math.max(0.65, Math.min(3.5, targetZoom * ratio));
        }
        const mdx = nextMidX - pinchMidX;
        const mdy = nextMidY - pinchMidY;
        const s = 0.024 / curZoom;
        const cos = Math.cos(curYaw);
        const sin = Math.sin(curYaw);
        panX = Math.max(-15, Math.min(15, panX + (-mdx * cos - mdy * sin) * s));
        panZ = Math.max(-13, Math.min(13, panZ + (mdx * sin - mdy * cos) * s));
        pinchDist = nextDist;
        pinchMidX = nextMidX;
        pinchMidY = nextMidY;
        return;
      }

      if (!dragging) {
        if (!manual) {
          dom.style.cursor = hitAgentAt(e.clientX, e.clientY) ? 'pointer' : 'grab';
        }
        return;
      }
      const dx = e.clientX - dragX;
      const dy = e.clientY - dragY;
      dragX = e.clientX;
      dragY = e.clientY;
      movedDist += Math.hypot(dx, dy);
      if (movedDist < 3) return;
      switchToFreeFromCurrent();
      if (dragMode === 'pan') {
        const s = 0.022 / curZoom;
        const cos = Math.cos(curYaw);
        const sin = Math.sin(curYaw);
        panX = Math.max(-15, Math.min(15, panX + (-dx * cos - dy * sin) * s));
        panZ = Math.max(-13, Math.min(13, panZ + (dx * sin - dy * cos) * s));
      } else {
        targetYaw -= dx * 0.0075;
        targetPitch = Math.max(0.32, Math.min(1.22, targetPitch + dy * 0.0055));
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      dom.releasePointerCapture?.(e.pointerId);
      if (activePointers.size === 1) {
        const rem = Array.from(activePointers.values())[0]!;
        dragX = rem.x;
        dragY = rem.y;
        return;
      }
      if (!dragging) return;
      dragging = false;
      if (!manual && movedDist < 5 && e.button === 0) {
        const picked = hitAgentAt(e.clientX, e.clientY);
        if (picked) {
          switchToFreeFromCurrent();
          panX = Math.max(-15, Math.min(15, picked.root.position.x - home.x));
          panZ = Math.max(-13, Math.min(13, picked.root.position.z - home.z));
          targetZoom = Math.max(targetZoom, 1.65);
          live.current.onSelectAgent?.(picked.key);
        }
      }
      dom.style.cursor = 'grab';
    };
    const onContextMenu = (e: MouseEvent) => {
      if (!manual) e.preventDefault();
    };
    const canWheelZoom = !embedded || allowWheelZoom;
    const onWheel = (e: WheelEvent) => {
      if (manual || !canWheelZoom) return;
      e.preventDefault();
      switchToFreeFromCurrent();
      targetZoom = Math.max(0.65, Math.min(4.2, targetZoom * (e.deltaY > 0 ? 0.9 : 1.1)));
      lastExternalZoom = targetZoom;
      live.current.onZoomChange?.(+(targetZoom).toFixed(2));
    };
    const onDblClick = () => {
      if (manual) return;
      targetYaw = defaultYaw;
      targetPitch = defaultPitch;
      targetZoom = defaultZoom;
      panX = 0;
      panZ = 0;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (manual || embedded) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        switchToFreeFromCurrent();
        keysDown.add(k);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (embedded) return;
      keysDown.delete(e.key.toLowerCase());
    };
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('contextmenu', onContextMenu);
    if (canWheelZoom) dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('dblclick', onDblClick);
    if (!embedded) {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
    }

    const placeCamera = (t: number) => {
      if (live.current.resetCamTick !== lastResetTick) {
        lastResetTick = live.current.resetCamTick;
        targetYaw = defaultYaw;
        targetPitch = defaultPitch;
        targetZoom = defaultZoom;
        panX = 0;
        panZ = 0;
      }
      if (live.current.externalZoom !== undefined && live.current.externalZoom !== lastExternalZoom) {
        lastExternalZoom = live.current.externalZoom;
        targetZoom = Math.max(0.65, Math.min(4.2, live.current.externalZoom));
      }
      const fp = live.current.focusPoint;
      if (fp && fp.tick !== lastFocusTick) {
        lastFocusTick = fp.tick;
        panX = Math.max(-15, Math.min(15, fp.x - home.x));
        panZ = Math.max(-13, Math.min(13, fp.z - home.z));
        if (fp.zoom !== undefined) {
          targetZoom = Math.max(0.65, Math.min(4.2, fp.zoom));
          lastExternalZoom = targetZoom;
        }
        if (fp.yaw !== undefined) targetYaw = fp.yaw;
        if (fp.pitch !== undefined) targetPitch = Math.max(0.28, Math.min(1.25, fp.pitch));
      }
      const isAuto = manual || live.current.cameraMode === 'otomatis';
      if (!isAuto) {
        // Smooth WASD / Arrow keyboard panning relative to camera yaw
        if (keysDown.size > 0) {
          const step = 0.24 / Math.max(0.75, curZoom);
          const fwd = (keysDown.has('w') || keysDown.has('arrowup') ? 1 : 0) - (keysDown.has('s') || keysDown.has('arrowdown') ? 1 : 0);
          const side = (keysDown.has('d') || keysDown.has('arrowright') ? 1 : 0) - (keysDown.has('a') || keysDown.has('arrowleft') ? 1 : 0);
          if (fwd || side) {
            const cos = Math.cos(curYaw);
            const sin = Math.sin(curYaw);
            panX = Math.max(-15, Math.min(15, panX + (side * cos - fwd * sin) * step));
            panZ = Math.max(-13, Math.min(13, panZ + (-side * sin - fwd * cos) * step));
          }
        }
        // Smooth damped free camera (orbit, tilt, pan seluruh sudut kantor!)
        curYaw += (targetYaw - curYaw) * 0.16;
        curPitch += (targetPitch - curPitch) * 0.16;
        curZoom += (targetZoom - curZoom) * 0.16;
        curPanX += (panX - curPanX) * 0.16;
        curPanZ += (panZ - curPanZ) * 0.16;
        look.set(home.x + curPanX, (portrait ? 2.15 : home.y), home.z + curPanZ);
      } else if (gentleOrbit && !reduce) {
        curYaw = defaultYaw + 0.12 * Math.sin(t * 0.22);
        curPitch = defaultPitch;
        curZoom = 1.02;
        look.copy(home);
        curPanX = 0;
        curPanZ = 0;
      } else if (cinematic && !reduce) {
        const swing = (portrait ? 0.12 : 0.26) * Math.sin(t * 0.18);
        curYaw = (portrait ? 1.15 : Math.PI / 4) + swing;
        curPitch = defaultPitch;
        const i = Math.floor(t / SHOT);
        const zA = shotAim(i - 1, aimA);
        const zB = shotAim(i, aimB);
        const f = Math.min(1, (t - i * SHOT) / 1.4);
        const e = f * f * (3 - 2 * f);
        look.copy(aimA).lerp(aimB, e);
        curZoom = zA + (zB - zA) * e;
        curPanX = look.x - home.x;
        curPanZ = look.z - home.z;
      } else {
        curYaw = portrait ? 1.15 : Math.PI / 4;
        curPitch = defaultPitch;
        curZoom = 1;
        look.copy(home);
      }
      const dist = 31;
      const horiz = dist * Math.cos(curPitch);
      camera.position.set(look.x + horiz * Math.sin(curYaw), look.y + dist * Math.sin(curPitch), look.z + horiz * Math.cos(curYaw));
      camera.lookAt(look);
      if (Math.abs(camera.zoom - curZoom) > 1e-4) {
        camera.zoom = curZoom;
        camera.updateProjectionMatrix();
      }
    };

    const proj = new Vector3();
    const place = (node: HTMLElement | null | undefined, at: Vector3) => {
      if (!node) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      proj.copy(at).project(camera);
      const x = ((proj.x + 1) / 2) * w;
      const y = ((1 - proj.y) / 2) * h;
      const halfBubble = Math.min(116, w * 0.36);
      const pad = 12;
      const shift =
        w > (halfBubble + pad) * 2
          ? x < halfBubble + pad
            ? halfBubble + pad - x
            : x > w - halfBubble - pad
              ? w - halfBubble - pad - x
              : 0
          : 0;
      node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      node.style.setProperty('--bx', `${shift.toFixed(1)}px`);
    };
    const boardAt = new Vector3(office.boardPos.x, office.boardPos.y, office.boardPos.z);
    const labelAt = new Vector3();
    const dest = new Vector3();
    const pos = new Vector3();
    const ahead = new Vector3();
    // Zero-collision Ring Walkway router around the Central Social Hub:
    // Every work suite exits cleanly via its doorway onto the empty Ring (N/S/W/E),
    // walks around the Ring, and enters the destination activity through its exact entrance!
    const buildPath = (from: Vector3, room: RoomKey, key: string, to: Vector3, spot: IdleSpot): [number, number][] => {
      const pts: [number, number][] = [[from.x, from.z]];
      let onSide: 'N' | 'S' | 'W' | 'E' = 'N';
      let curX = from.x;

      // 1. Exit own suite through its official open doorway onto the empty 2m Corridor Ring
      if (key === 'pemimpin' || from.x < -7.0) {
        // Walk cleanly around right side of Executive CEO Desk & Guest Chairs before exiting door x = -8.6!
        pts.push([-8.05, from.z], [-8.05, -5.0], [-8.6, -5.0], [-8.6, RING_N]);
        onSide = 'N';
        curX = -8.6;
      } else if (room === 'analisis' || from.x > 7.8) {
        pts.push([9.0, from.z], [9.0, 1.1], [RING_E, 1.1]);
        onSide = 'E';
        curX = RING_E;
      } else if (room === 'keuangan') {
        pts.push([-3.9, from.z], [-3.9, RING_N]);
        onSide = 'N';
        curX = -3.9;
      } else if (room === 'operasional') {
        pts.push([2.0, from.z], [2.0, RING_N]);
        onSide = 'N';
        curX = 2.0;
      } else {
        // Pemasaran
        pts.push([8.2, from.z], [8.2, RING_N]);
        onSide = 'N';
        curX = 8.2;
      }

      const clampX = (x: number) => Math.max(RING_W, Math.min(RING_E, x));

      const goRing = (targetSide: 'N' | 'S' | 'W' | 'E', tx: number, tz: number) => {
        if (onSide === targetSide) {
          pts.push([tx, tz]);
          return;
        }
        const rx = clampX(curX);
        if (onSide === 'N') {
          if (targetSide === 'W') {
            pts.push([RING_W, RING_N], [RING_W, tz]);
          } else if (targetSide === 'E') {
            pts.push([RING_E, RING_N], [RING_E, tz]);
          } else {
            const edgeX = rx < 0 ? RING_W : RING_E;
            pts.push([edgeX, RING_N], [edgeX, RING_S], [tx, RING_S]);
          }
        } else if (onSide === 'E') {
          if (targetSide === 'N') {
            pts.push([RING_E, RING_N], [tx, RING_N]);
          } else if (targetSide === 'S') {
            pts.push([RING_E, RING_S], [tx, RING_S]);
          } else {
            pts.push([RING_E, RING_N], [RING_W, RING_N], [RING_W, tz]);
          }
        }
      };

      // 2. Approach every destination from its OPEN FRONT SIDE — ZERO clipping through sofas, tables, or walls!
      if (spot === 'game') {
        goRing('N', -1.55, RING_N);
        pts.push([-1.55, to.z], [to.x, to.z]);
      } else if (spot === 'sofa') {
        // Enter open center lane between Bean Bags & Coffee Table (x = -1.35), then walk in front of sofa seat!
        goRing('N', -1.35, RING_N);
        const frontZ = to.z < 1.0 ? -0.15 : 2.15;
        pts.push([-1.35, frontZ], [to.x, frontZ], [to.x, to.z]);
      } else if (spot === 'kopi') {
        // Enter open kitchen lane south of Pantry counter (z = -0.28)
        goRing('N', 2.05, RING_N);
        pts.push([2.05, -0.28], [to.x, -0.28], [to.x, to.z]);
      } else if (spot === 'kantin') {
        // Enter south stools from South Corridor, or north stools cleanly from open kitchen lane!
        if (to.z > 2.0) {
          goRing('S', 3.95, RING_S);
          pts.push([3.95, 3.45], [to.x, 3.45], [to.x, to.z]);
        } else {
          goRing('N', 2.05, RING_N);
          pts.push([2.05, 0.75], [to.x, 0.75], [to.x, to.z]);
        }
      } else if (spot === 'meeting' || spot === 'papan') {
        goRing('S', -4.9, RING_S);
        pts.push([-4.9, 7.25], [to.x, 7.25], [to.x, to.z]);
      } else if (spot === 'print') {
        goRing('S', -8.4, RING_S);
        pts.push([-8.4, 7.35], [to.x, 7.35], [to.x, to.z]);
      } else if (spot === 'arsip') {
        goRing('W', RING_W, 2.7);
        pts.push([-9.6, 2.7], [to.x, to.z]);
      } else if (spot === 'toilet') {
        goRing('W', RING_W, -0.6);
        pts.push([-9.4, -0.6], [to.x, to.z]);
      } else {
        pts.push([to.x, to.z]);
      }
      return pts;
    };
    const buildReturnToDeskPath = (
      fromX: number,
      fromZ: number,
      room: RoomKey,
      key: string,
      seatPos: Vector3
    ): [number, number][] => {
      const pts: [number, number][] = [[fromX, fromZ]];
      const clampedX = Math.max(RING_W, Math.min(RING_E, fromX));

      // Route cleanly from current spot onto North/East Ring corridor
      if (fromZ > 4.2) {
        const edgeX = fromX < 0 ? RING_W : RING_E;
        pts.push([clampedX, RING_S], [edgeX, RING_S], [edgeX, RING_N]);
      } else if (fromX < -7.4 && fromZ > -3.8) {
        pts.push([RING_W, fromZ], [RING_W, RING_N]);
      } else if (Math.abs(fromZ - RING_N) > 0.6 && fromZ > -4.2) {
        pts.push([clampedX, RING_N]);
      }

      // Enter target division room through its doorway to desk chair
      if (key === 'pemimpin' || seatPos.x < -7.0) {
        pts.push([-8.6, RING_N], [-8.6, -5.0], [-8.05, -5.0], [-8.05, seatPos.z], [seatPos.x, seatPos.z]);
      } else if (room === 'analisis' || seatPos.x > 7.8) {
        pts.push([RING_E, RING_N], [RING_E, 1.1], [9.0, 1.1], [9.0, seatPos.z], [seatPos.x, seatPos.z]);
      } else if (room === 'keuangan') {
        pts.push([-3.9, RING_N], [-3.9, seatPos.z], [seatPos.x, seatPos.z]);
      } else if (room === 'operasional') {
        pts.push([2.0, RING_N], [2.0, seatPos.z], [seatPos.x, seatPos.z]);
      } else {
        pts.push([8.2, RING_N], [8.2, seatPos.z], [seatPos.x, seatPos.z]);
      }
      return pts;
    };

    const pathLen = (pts: [number, number][]) => {
      let total = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        total += Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
      }
      return total || 1;
    };
    const samplePath = (pts: [number, number][], k: number, out: Vector3) => {
      const total = pathLen(pts);
      let d = Math.max(0, Math.min(1, k)) * total;
      for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
        if (d <= l || i === pts.length - 2) {
          const f = l > 1e-6 ? Math.min(1, d / l) : 1;
          return out.set(
            pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * f,
            0,
            pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * f,
          );
        }
        d -= l;
      }
      const last = pts[pts.length - 1]!;
      return out.set(last[0], 0, last[1]);
    };

    let lastStateKey = '';
    const applyState = (t: number) => {
      const { desks: list, boardCount: count, phase: curPhase } = live.current;
      const isNight = curPhase === 'malam';
      const isSunset = curPhase === 'sore';
      const isNoon = curPhase === 'siang';
      const activeRooms = new Set<RoomKey>(list.map((x) => x.desk.room));
      const stateKey = `${curPhase}:${Array.from(activeRooms).sort().join(',')}`;
      if (stateKey !== lastStateKey) {
        lastStateKey = stateKey;
        hemi.intensity = isNight ? 0.78 : isSunset ? 1.05 : isNoon ? 1.38 : 1.22;
        hemi.color.set(isNight ? '#8fb3ff' : isSunset ? '#ffd6b0' : isNoon ? '#f0f7ff' : '#dceaff');
        sun.intensity = isNight ? 0.75 : isSunset ? 1.35 : isNoon ? 1.65 : 1.5;
        sun.color.set(isNight ? '#9cc2ff' : isSunset ? '#ffbe82' : isNoon ? '#ffffff' : '#eef5ff');
        rim.intensity = isNight ? 0.3 : isSunset ? 0.45 : 0.35;
        rim.color.set(isSunset ? '#ff99c8' : '#90b8ff');
        amb.intensity = isNight ? 0.24 : isSunset ? 0.3 : 0.36;
        office.setRoomStates(activeRooms, curPhase);
      }
      notes.forEach((n, i) => (n.visible = i < count));
      const inAllHands = !!live.current.allHandsMeeting;
      let anySleeping = false;
      let staffSeatIdx = 0;
      // Reservasi slot unik per frame agar 2 agen TIDAK PERNAH ketimpa duduk di bean bag/sofa/kursi yang sama!
      const usedSlots = new Set<string>();
      const claimSlot = (
        candidates: readonly { id: string; x: number; z: number; rot: number; sit: boolean; seatY: number; action: ChibiAction }[],
        startIdx: number,
      ) => {
        for (let off = 0; off < candidates.length; off++) {
          const c = candidates[(startIdx + off) % candidates.length]!;
          if (!usedSlots.has(c.id)) {
            usedSlots.add(c.id);
            return c;
          }
        }
        return null;
      };
      const ACTIVITY_SLOTS: Record<
        Exclude<IdleSpot, 'meja'>,
        readonly { id: string; x: number; z: number; rot: number; sit: boolean; seatY: number; action: ChibiAction }[]
      > = {
        game: [
          { id: 'game-0', x: -2.85, z: -0.3, rot: Math.PI / 2, sit: true, seatY: 0.04, action: 'gaming' },
          { id: 'game-1', x: -2.55, z: 1.0, rot: Math.PI / 2, sit: true, seatY: 0.04, action: 'gaming' },
          { id: 'game-2', x: -2.85, z: 2.3, rot: Math.PI / 2, sit: true, seatY: 0.04, action: 'gaming' },
        ],
        sofa: [
          { id: 'sofa-0', x: -0.07, z: -0.88, rot: Math.PI, sit: true, seatY: -0.1, action: 'chatting' },
          { id: 'sofa-1', x: 0.55, z: -0.88, rot: Math.PI, sit: true, seatY: -0.1, action: 'chatting' },
          { id: 'sofa-2', x: 1.17, z: -0.88, rot: Math.PI, sit: true, seatY: -0.1, action: 'chatting' },
          { id: 'sofa-3', x: -0.07, z: 2.88, rot: 0, sit: true, seatY: -0.1, action: 'chatting' },
          { id: 'sofa-4', x: 0.55, z: 2.88, rot: 0, sit: true, seatY: -0.1, action: 'chatting' },
          { id: 'sofa-5', x: 1.17, z: 2.88, rot: 0, sit: true, seatY: -0.1, action: 'chatting' },
        ],
        kopi: [
          { id: 'kopi-0', x: 3.35, z: -0.42, rot: 0, sit: false, seatY: 0, action: 'coffee' },
          { id: 'kopi-1', x: 3.95, z: -0.42, rot: 0, sit: false, seatY: 0, action: 'coffee' },
          { id: 'kopi-2', x: 4.55, z: -0.42, rot: 0, sit: false, seatY: 0, action: 'coffee' },
        ],
        kantin: [
          { id: 'kantin-0', x: 3.5, z: 2.88, rot: 0, sit: true, seatY: -0.05, action: 'eating' },
          { id: 'kantin-1', x: 4.4, z: 2.88, rot: 0, sit: true, seatY: -0.05, action: 'eating' },
          { id: 'kantin-2', x: 3.5, z: 1.44, rot: Math.PI, sit: true, seatY: -0.05, action: 'eating' },
          { id: 'kantin-3', x: 4.4, z: 1.44, rot: Math.PI, sit: true, seatY: -0.05, action: 'eating' },
        ],
        meeting: [
          { id: 'meet-0', x: -3.05, z: 8.4, rot: Math.PI, sit: true, seatY: 0, action: 'meeting' },
          { id: 'meet-1', x: -1.75, z: 8.4, rot: Math.PI, sit: true, seatY: 0, action: 'meeting' },
          { id: 'meet-2', x: -0.45, z: 8.4, rot: Math.PI, sit: true, seatY: 0, action: 'meeting' },
          { id: 'meet-3', x: 0.85, z: 8.4, rot: Math.PI, sit: true, seatY: 0, action: 'meeting' },
        ],
        papan: [
          { id: 'papan-0', x: 0.35, z: 7.2, rot: 0, sit: false, seatY: 0, action: 'archiving' },
          { id: 'papan-1', x: 1.15, z: 7.2, rot: 0, sit: false, seatY: 0, action: 'archiving' },
        ],
        print: [
          { id: 'print-0', x: -8.5, z: 7.95, rot: Math.PI, sit: false, seatY: 0, action: 'printing' },
          { id: 'print-1', x: -7.35, z: 7.95, rot: Math.PI, sit: false, seatY: 0, action: 'printing' },
          { id: 'print-2', x: -9.85, z: 8.45, rot: Math.PI / 2, sit: false, seatY: 0, action: 'printing' },
        ],
        arsip: [
          { id: 'arsip-0', x: -10.4, z: 2.25, rot: 0, sit: false, seatY: 0, action: 'archiving' },
          { id: 'arsip-1', x: -9.2, z: 2.25, rot: 0, sit: false, seatY: 0, action: 'archiving' },
        ],
        toilet: [
          { id: 'toilet-0', x: -9.76, z: -1.15, rot: 0, sit: false, seatY: 0, action: 'washing' },
          { id: 'toilet-1', x: -9.04, z: -1.15, rot: 0, sit: false, seatY: 0, action: 'washing' },
        ],
      };
      for (const a of actors) {
        const d = list.find((x) => x.desk.key === a.key);
        const isLive = live.current.liveKeys.includes(a.key);
        const act = d?.doing.activity ?? 'pulang';
        const sleeping = !inAllHands && act === 'pulang';
        if (sleeping) anySleeping = true;
        // Agen TIDAK menghilang saat jam pulang — mereka stay & tidur bareng di Central Social Hub!
        a.root.visible = true;
        const busy = act === 'kerja' || act === 'laporan';
        const sm = a.screen.material as MeshLambertMaterial;
        sm.emissive.set(
          busy
            ? act === 'laporan'
              ? '#7bdff2'
              : '#66e3a5'
            : act === 'belajar'
              ? '#ffd166'
              : act === 'istirahat'
                ? '#475569'
                : act === 'siaga'
                  ? '#5b4a92'
                  : '#000000',
        );
        sm.emissiveIntensity = sleeping ? 0 : busy ? 0.8 + (reduce ? 0 : 0.2 * Math.sin(t * 9 + a.phase)) : act === 'istirahat' ? 0.25 : 0.6;
        a.book.visible = act === 'belajar';
        const lampOn = act === 'belajar' || (isNight && !sleeping);
        a.lamp.visible = lampOn;
        if (a.light) a.light.intensity = lampOn && isNight ? 2.2 : 0;
        const dm = a.deskTop.material as MeshLambertMaterial;
        if (d?.urgent.length && !sleeping && !inAllHands) {
          dm.emissive.set('#f3355b');
          dm.emissiveIntensity = reduce ? 0.5 : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 6));
        } else dm.emissiveIntensity = 0;

        // Mode Meeting Tim (All-Hands): Pemimpin presentasi di depan TV, seluruh 9 staf duduk rapi mengelilingi meja rapat!
        if (inAllHands && !isLive) {
          a.wasDeskBound = false;
          a.walkBackPath = null;
          if (a.key === 'pemimpin') {
            a.root.position.set(MEETING_LEADER_SPOT.x, 0, MEETING_LEADER_SPOT.z);
            a.root.rotation.set(0, MEETING_LEADER_SPOT.rot, 0);
            a.label.set(MEETING_LEADER_SPOT.x, 2.22, MEETING_LEADER_SPOT.z);
            animateChibi(a.rig, t, a.phase, {
              sitting: false,
              walking: false,
              activity: 'kerja',
              reduce,
              action: 'presenting',
              isLive: false,
            });
          } else {
            const seatSpot = MEETING_STAFF_SEATS[staffSeatIdx % MEETING_STAFF_SEATS.length]!;
            staffSeatIdx++;
            a.root.position.set(seatSpot.x, 0, seatSpot.z);
            a.root.rotation.set(0, seatSpot.rot, 0);
            a.label.set(seatSpot.x, 2.02, seatSpot.z);
            animateChibi(a.rig, t, a.phase, {
              sitting: true,
              walking: false,
              activity: 'kerja',
              reduce,
              action: 'meeting',
              isLive: false,
            });
          }
          continue;
        }

        // Jam pulang / malam: semua agen tidur pulas di sofa, bean bag, matras lantai & meja kantin ruang tengah!
        if (sleeping) {
          a.wasDeskBound = false;
          a.walkBackPath = null;
          const sp = SLEEP_SPOTS[a.index % SLEEP_SPOTS.length]!;
          a.root.position.set(sp.x, sp.y, sp.z);
          a.root.rotation.set(0, sp.rot, 0);
          a.label.set(sp.x, sp.labelY, sp.z);
          animateChibi(a.rig, t, a.phase, {
            sitting: sp.action === 'sleepSit' || sp.action === 'sleepLeanL' || sp.action === 'sleepLeanR' || sp.action === 'sleepDesk',
            walking: false,
            activity: act,
            reduce,
            action: sp.action,
            isLive: false,
          });
          continue;
        }

        // Seated, or (siaga/istirahat, cinematic) enjoying 8+ real-life office activities at constant ~1.35 m/s!
        const isDeskBound = act === 'kerja' || act === 'laporan' || act === 'belajar';
        if (isDeskBound && !a.wasDeskBound && !reduce) {
          const distFromSeat = Math.hypot(
            a.root.position.x - a.seat.x,
            a.root.position.z - a.seat.z
          );
          if (distFromSeat > 0.42) {
            const retPts = buildReturnToDeskPath(
              a.root.position.x,
              a.root.position.z,
              d?.desk.room ?? 'operasional',
              a.key,
              a.seat
            );
            const totalDist = pathLen(retPts);
            a.walkBackPath = retPts;
            a.walkBackStartT = t;
            a.walkBackDur = Math.min(1.65, Math.max(0.55, totalDist / 8.0));
          } else {
            a.walkBackPath = null;
          }
        } else if (!isDeskBound) {
          a.walkBackPath = null;
        }
        a.wasDeskBound = isDeskBound;

        if (isDeskBound && a.walkBackPath && !reduce) {
          const elapsed = t - a.walkBackStartT;
          if (elapsed < a.walkBackDur) {
            const prog = Math.max(0, Math.min(1, elapsed / a.walkBackDur));
            const eased = prog * prog * (3 - 2 * prog);
            samplePath(a.walkBackPath, eased, pos);
            samplePath(a.walkBackPath, Math.min(1, eased + 0.025), ahead);
            const dx = ahead.x - pos.x;
            const dz = ahead.z - pos.z;
            a.root.position.set(pos.x, 0, pos.z);
            if (dx * dx + dz * dz > 1e-8) {
              a.root.rotation.set(0, Math.atan2(-dx, -dz), 0);
            }
            a.label.set(pos.x, 2.18, pos.z);
            animateChibi(a.rig, t, a.phase, {
              sitting: false,
              walking: true,
              activity: act,
              reduce,
              action: 'idle',
              isLive,
            });
            continue;
          }
          a.walkBackPath = null;
        }
        let k = 0;
        let walking = false;
        let going = true;
        let destFaceRot = 0;
        let destSit = false;
        let destSeatY = 0;
        let chibiAction: ChibiAction = 'idle';
        let pts: [number, number][] = [
          [a.seat.x, a.seat.z],
          [a.seat.x, a.seat.z],
        ];
        if (cinematic && (act === 'siaga' || act === 'istirahat') && !reduce) {
          const spots: readonly Exclude<IdleSpot, 'meja'>[] =
            act === 'istirahat'
              ? ['game', 'sofa', 'kantin', 'kopi', 'sofa', 'kantin']
              : ['game', 'sofa', 'kopi', 'kantin', 'meeting', 'print', 'arsip', 'toilet', 'papan'];
          const shifted = t + a.index * 9.3;
          const nCycle = Math.floor(shifted / 46);
          const inCycle = ((shifted % 46) + 46) % 46;
          const startSpotIdx = (((nCycle + a.index) % spots.length) + spots.length) % spots.length;

          // Pick the first activity that has a FREE unoccupied slot so 2 agents NEVER overlap on a bean bag or seat!
          let chosenSpot: Exclude<IdleSpot, 'meja'> = spots[startSpotIdx]!;
          let claimed = claimSlot(ACTIVITY_SLOTS[chosenSpot], a.index);
          if (!claimed) {
            for (let sOff = 1; sOff < spots.length; sOff++) {
              const alt = spots[(startSpotIdx + sOff) % spots.length]!;
              const hit = claimSlot(ACTIVITY_SLOTS[alt], a.index);
              if (hit) {
                chosenSpot = alt;
                claimed = hit;
                break;
              }
            }
          }
          if (claimed) {
            dest.set(claimed.x, 0, claimed.z);
            destFaceRot = claimed.rot;
            destSit = claimed.sit;
            destSeatY = claimed.seatY;
            chibiAction = claimed.action;

            pts = buildPath(a.seat, d?.desk.room ?? 'operasional', a.key, dest, chosenSpot);
            const dist = pathLen(pts);
            const walkDur = Math.max(2.6, Math.min(16.0, dist / 1.35)); // Constant ~1.35 m/s relaxed stroll
            const stayDur = 12.0;
            const ease = (x: number) => x * x * (3 - 2 * x);
            if (inCycle < walkDur) {
              k = ease(inCycle / walkDur);
              walking = true;
              going = true;
            } else if (inCycle < walkDur + stayDur) {
              k = 1;
              walking = false;
            } else if (inCycle < walkDur * 2 + stayDur) {
              k = 1 - ease((inCycle - walkDur - stayDur) / walkDur);
              walking = true;
              going = false;
            } else {
              k = 0;
              walking = false;
              chibiAction = 'idle';
            }
          } else {
            dest.copy(a.seat);
          }
        } else {
          dest.copy(a.seat);
        }
        const standing = k > 0;
        if (standing) samplePath(pts, k, pos);
        else pos.copy(a.seat);
        a.root.position.copy(pos);
        const sitting = !standing || (destSit && k === 1);
        if (standing && walking) {
          samplePath(pts, Math.min(1, Math.max(0, k + (going ? 0.015 : -0.015))), ahead);
          const dx = ahead.x - pos.x;
          const dz = ahead.z - pos.z;
          if (dx * dx + dz * dz > 1e-8) a.root.rotation.set(0, Math.atan2(-dx, -dz), 0);
        } else if (!standing) a.root.rotation.set(0, a.seatRot, 0);
        else a.root.rotation.set(0, destFaceRot, 0);
        a.root.position.y = k === 1 && destSit ? destSeatY : 0;
        a.label.set(pos.x, standing && !sitting ? 2.18 : 2.05, pos.z);
        const activeAction: ChibiAction = k === 1 && !walking ? chibiAction : 'idle';
        animateChibi(a.rig, t, a.phase, { sitting, walking, activity: act, reduce, action: activeAction, isLive });
      }
      office.setSleepMode(anySleeping);
    };

    let readyFired = false;
    const draw = (t: number) => {
      placeCamera(t);
      applyState(t);
      renderer.render(scene, camera);
      for (const a of actors) place(anchors.current?.get(a.key), labelAt.set(a.label.x, a.label.y + naik, a.label.z));
      place(boardAnchor.current, boardAt);
      live.current.dirty = false;
      if (!readyFired) {
        readyFired = true;
        onReady?.();
        window.dispatchEvent(new CustomEvent('nova:3d-ready'));
      }
    };
    let lastT = 0;
    if (driveRef) driveRef.current = (t: number) => draw((lastT = t));
    if (manual) redraw = () => draw(lastT);

    let raf = 0;
    let running = true;
    let visible = true;
    let last = 0;
    const minGap = touch || embedded ? 1000 / 30 : 0;
    const start = performance.now();
    const frame = (now: number) => {
      raf = 0;
      if (!running || !visible || document.hidden) return;
      if (now - last >= minGap) {
        last = now;
        draw((now - start) / 1000);
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!manual && !raf && running) raf = requestAnimationFrame(frame);
    };
    const poll = reduce ? window.setInterval(() => live.current.dirty && kick(), 250) : 0;
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible) kick();
    });
    io.observe(el);
    const onVis = () => !document.hidden && kick();
    document.addEventListener('visibilitychange', onVis);
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      onFail?.();
      window.dispatchEvent(new CustomEvent('nova:3d-ready'));
    });
    if (manual) draw(0);
    else {
      draw(0);
      kick();
    }

      return () => {
        running = false;
        if (driveRef) driveRef.current = null;
        if (raf) cancelAnimationFrame(raf);
        window.clearInterval(poll);
        window.clearTimeout(resizeTimer);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('contextmenu', onContextMenu);
        dom.removeEventListener('wheel', onWheel);
        dom.removeEventListener('dblclick', onDblClick);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        for (const d of disposables) d.dispose();
        K.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    };

    if (manual) {
      cleanupScene = startScene();
    } else {
      // Biarkan overlay loading menggambar 2 frame pertama dulu sebelum WebGL merakit scene 3D
      initRaf = requestAnimationFrame(() => {
        if (disposed) return;
        initRaf = requestAnimationFrame(() => {
          if (!disposed) cleanupScene = startScene();
        });
      });
    }

    return () => {
      disposed = true;
      if (initRaf) cancelAnimationFrame(initRaf);
      cleanupScene?.();
    };
    // The scene is built once per set of desks; their state is read live from `live`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desks.map((d) => `${d.desk.key}:${d.desk.color}:${d.desk.x}:${d.desk.z}:${JSON.stringify(d.agen.tampilan ?? '')}`).join(','), cinematic, manual, gaya]);

  return <div ref={host} className="ko-canvas" />;
}
