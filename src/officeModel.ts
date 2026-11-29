/**
 * 1 Model Kantor Dinamis Futuristik — Arsitektur "Central Social Hub" (26m × 20m, Koridor Penuh Bebas Bentrok).
 * - Koridor Utara penuh (Z: -4.2 .. -2.2) & Koridor Selatan penuh (Z: +4.4 .. +6.0): NOL pintu bentrok / ruangan terkurung!
 * - Dinding bertekstur (panel beton arsitektural + aksen kisi kayu hangat) lengkap dengan lukisan berbingkai,
 *   rak dinding, dan jam; kaca hanya dipakai secukupnya sebagai aksen arsitektural (jendela kota & Ruang Pemimpin/Meeting).
 */
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import { KANTOR, RUANGAN, type RoomKey } from './config';
import type { TimePhase } from './office';
import { kotakBulat } from './gaya/alat';

export interface RoomVisual {
  key: RoomKey;
  label: string;
  accent: string;
  floorMat: MeshStandardMaterial;
  ledMat: MeshStandardMaterial;
  signMat: MeshBasicMaterial;
  signTexOpen: CanvasTexture;
  signTexLocked: CanvasTexture;
  lockOverlay: Mesh;
  rugMesh: Mesh;
  roomLight: PointLight | null;
}

export interface OfficeShell {
  rooms: RoomVisual[];
  windowGlassMat: MeshStandardMaterial;
  cityDayTex: CanvasTexture;
  citySunsetTex: CanvasTexture;
  cityNightTex: CanvasTexture;
  ledAccentMats: MeshStandardMaterial[];
  notes: Mesh[];
  boardPos: { x: number; y: number; z: number };
  setRoomStates(activeRooms: Set<RoomKey>, phase: TimePhase): void;
  setSleepMode(sleeping: boolean): void;
}

export interface BuildOfficeShellOptions {
  parent: Group;
  enableLights: boolean;
  track: <T extends { dispose(): void }>(x: T) => T;
}

/** Jalur Ring Walkway kosong 2m mengelilingi Central Social Hub — dijamin 100% bebas pintu bentrok. */
export const FLOORPLAN = {
  ringN: -3.2,
  ringS: 5.2,
  ringW: -6.8,
  ringE: 6.8,
} as const;

function makeCanvas(
  track: <T extends { dispose(): void }>(x: T) => T,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeat?: [number, number] },
): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = track(new CanvasTexture(c));
  tex.colorSpace = SRGBColorSpace;
  if (opts?.repeat) {
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  return tex;
}

function createTileTexture(
  track: <T extends { dispose(): void }>(x: T) => T,
  baseRgb: [number, number, number],
  lineRgba: string,
  repeat: [number, number],
) {
  return makeCanvas(
    track,
    256,
    256,
    (g, w, h) => {
      g.fillStyle = `rgb(${baseRgb[0]}, ${baseRgb[1]}, ${baseRgb[2]})`;
      g.fillRect(0, 0, w, h);
      const tiles = 4;
      const s = w / tiles;
      for (let y = 0; y < tiles; y++) {
        for (let x = 0; x < tiles; x++) {
          const v = ((x * 7 + y * 13) % 5) * 3 - 4;
          g.fillStyle = `rgb(${baseRgb[0] + v}, ${baseRgb[1] + v}, ${baseRgb[2] + v})`;
          g.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
        }
      }
      g.strokeStyle = lineRgba;
      g.lineWidth = 2;
      for (let i = 0; i <= tiles; i++) {
        g.beginPath();
        g.moveTo(i * s, 0);
        g.lineTo(i * s, h);
        g.stroke();
        g.beginPath();
        g.moveTo(0, i * s);
        g.lineTo(w, i * s);
        g.stroke();
      }
    },
    { repeat },
  );
}

/** Tekstur dinding panel beton/plaster arsitektural dengan garis nat halus dan grain lembut. */
function createWallPanelTex(track: <T extends { dispose(): void }>(x: T) => T, baseRgb: [number, number, number]) {
  return makeCanvas(
    track,
    256,
    256,
    (g, w, h) => {
      g.fillStyle = `rgb(${baseRgb[0]}, ${baseRgb[1]}, ${baseRgb[2]})`;
      g.fillRect(0, 0, w, h);
      // Subtle matte plaster speckle
      for (let i = 0; i < 650; i++) {
        const px = (i * 73) % w;
        const py = (i * 137) % h;
        const d = (i % 3) * 4 - 4;
        g.fillStyle = `rgba(${baseRgb[0] + d + 12}, ${baseRgb[1] + d + 12}, ${baseRgb[2] + d + 16}, 0.25)`;
        g.fillRect(px, py, 3, 3);
      }
      // Subtle vertical architectural panel seams
      g.strokeStyle = 'rgba(15, 20, 32, 0.35)';
      g.lineWidth = 2;
      for (const sx of [64, 128, 192]) {
        g.beginPath();
        g.moveTo(sx, 0);
        g.lineTo(sx, h);
        g.stroke();
      }
      // Horizontal architectural reveal groove
      g.strokeStyle = 'rgba(200, 220, 255, 0.1)';
      g.beginPath();
      g.moveTo(0, 128);
      g.lineTo(w, 128);
      g.stroke();
    },
    { repeat: [2, 1] },
  );
}

/** Tekstur dinding kisi kayu vertikal modern (wood slat accent wall). */
function createWoodSlatTex(track: <T extends { dispose(): void }>(x: T) => T) {
  return makeCanvas(
    track,
    256,
    256,
    (g, w, h) => {
      g.fillStyle = '#1b1d26';
      g.fillRect(0, 0, w, h);
      const slats = 12;
      const step = w / slats;
      for (let i = 0; i < slats; i++) {
        const shade = (i % 3) * 8;
        g.fillStyle = `rgb(${112 + shade}, ${82 + Math.floor(shade * 0.7)}, ${62 + Math.floor(shade * 0.5)})`;
        g.fillRect(i * step + 3, 0, step - 6, h);
        g.fillStyle = 'rgba(255, 225, 190, 0.12)';
        g.fillRect(i * step + 3, 0, 2, h);
      }
    },
    { repeat: [2, 1] },
  );
}

/** Tekstur lukisan poster modern berbingkai untuk hiasan dinding interior. */
function createWallArtTex(track: <T extends { dispose(): void }>(x: T) => T, palette: [string, string, string]) {
  return makeCanvas(track, 192, 128, (g, w, h) => {
    g.fillStyle = '#121826';
    g.fillRect(0, 0, w, h);
    g.fillStyle = palette[0];
    g.beginPath();
    g.arc(w * 0.34, h * 0.52, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = palette[1];
    g.beginPath();
    g.moveTo(w * 0.42, h * 0.85);
    g.lineTo(w * 0.68, h * 0.24);
    g.lineTo(w * 0.9, h * 0.85);
    g.closePath();
    g.fill();
    g.strokeStyle = palette[2];
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(18, h * 0.76);
    g.quadraticCurveTo(w * 0.5, h * 0.18, w - 18, h * 0.64);
    g.stroke();
  });
}

function createCitySkylineTexture(track: <T extends { dispose(): void }>(x: T) => T, mode: 'day' | 'sunset' | 'night') {
  return makeCanvas(track, 512, 320, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (mode === 'night') {
      sky.addColorStop(0, '#0b1024');
      sky.addColorStop(0.55, '#1a2748');
      sky.addColorStop(1, '#314c78');
    } else if (mode === 'sunset') {
      sky.addColorStop(0, '#27264d');
      sky.addColorStop(0.5, '#7c4d6e');
      sky.addColorStop(0.82, '#e28466');
      sky.addColorStop(1, '#ffd093');
    } else {
      sky.addColorStop(0, '#304973');
      sky.addColorStop(0.55, '#597ea8');
      sky.addColorStop(1, '#9ab8d8');
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    const glow = g.createRadialGradient(w * 0.55, h * 0.85, 10, w * 0.55, h * 0.85, w * 0.65);
    glow.addColorStop(
      0,
      mode === 'night'
        ? 'rgba(120, 175, 255, 0.35)'
        : mode === 'sunset'
          ? 'rgba(255, 188, 120, 0.52)'
          : 'rgba(210, 232, 255, 0.48)',
    );
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);

    const farBuildings = [
      [18, 120, 42], [72, 95, 36], [120, 140, 48], [182, 75, 44], [240, 110, 52],
      [304, 65, 38], [352, 100, 46], [412, 85, 40], [462, 125, 42],
    ] as const;
    g.fillStyle = mode === 'night' ? 'rgba(18, 28, 52, 0.82)' : mode === 'sunset' ? 'rgba(48, 34, 64, 0.72)' : 'rgba(42, 62, 96, 0.62)';
    for (const [bx, by, bw] of farBuildings) g.fillRect(bx, by, bw, h - by);

    const nearBuildings = [
      [42, 145, 50], [138, 118, 54], [218, 92, 56], [318, 126, 52], [404, 108, 60],
    ] as const;
    for (const [bx, by, bw] of nearBuildings) {
      g.fillStyle = mode === 'night' ? '#11182c' : mode === 'sunset' ? '#241e38' : '#243452';
      g.fillRect(bx, by, bw, h - by);
      for (let wy = by + 12; wy < h - 18; wy += 12) {
        for (let wx = bx + 7; wx < bx + bw - 9; wx += 9) {
          if ((wx * 13 + wy * 7) % 11 > (mode === 'night' ? 4 : mode === 'sunset' ? 5 : 7)) {
            g.fillStyle =
              mode === 'night'
                ? 'rgba(186, 224, 255, 0.72)'
                : mode === 'sunset'
                  ? 'rgba(255, 226, 168, 0.7)'
                  : 'rgba(225, 240, 255, 0.45)';
            g.fillRect(wx, wy, 4, 5);
          }
        }
      }
    }
  });
}

function createWallBrandTexture(track: <T extends { dispose(): void }>(x: T) => T, title: string) {
  return makeCanvas(track, 512, 140, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.shadowColor = 'rgba(160, 215, 255, 0.9)';
    g.shadowBlur = 18;
    g.fillStyle = '#f0f7ff';
    g.beginPath();
    g.moveTo(54, 96);
    g.lineTo(84, 44);
    g.lineTo(106, 80);
    g.lineTo(122, 56);
    g.lineTo(146, 96);
    g.lineTo(126, 96);
    g.lineTo(118, 82);
    g.lineTo(106, 96);
    g.lineTo(84, 66);
    g.lineTo(72, 96);
    g.closePath();
    g.fill();

    g.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(title, 166, h / 2 + 2, w - 186);
  });
}

function createSignTexture(
  track: <T extends { dispose(): void }>(x: T) => T,
  label: string,
  accent: string,
  status?: 'AKTIF' | 'TERKUNCI',
) {
  return makeCanvas(track, 320, 68, (g, w, h) => {
    const open = status !== 'TERKUNCI';
    g.fillStyle = open ? '#141926' : '#10131c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = open ? accent : '#384052';
    g.fillRect(0, 0, w, 6);

    g.beginPath();
    g.arc(26, h / 2 + 3, 6.5, 0, Math.PI * 2);
    g.fillStyle = open ? accent : '#4b5568';
    g.fill();

    g.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = open ? '#f1f5ff' : '#647088';
    g.fillText(label.toUpperCase(), 44, h / 2 + 3, status ? 182 : 258);

    if (status) {
      g.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillStyle = open ? '#9ee8c8' : '#7a8499';
      g.fillText(status, w - 16, h / 2 + 3);
    }
  });
}

function createPresentationScreenTex(track: <T extends { dispose(): void }>(x: T) => T) {
  return makeCanvas(track, 320, 180, (g, w, h) => {
    g.fillStyle = '#0d1426';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#38bdf8';
    g.fillRect(0, 0, w, 6);
    g.fillStyle = '#e2ecff';
    g.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    g.fillText('WEEKLY SPRINT & TARGET', 20, 34);
    const bars = [48, 72, 60, 92, 84, 108];
    bars.forEach((bh, idx) => {
      g.fillStyle = idx >= 4 ? '#34d399' : '#38bdf8';
      g.fillRect(24 + idx * 32, h - 22 - bh, 18, bh);
    });
    g.strokeStyle = '#a78bfa';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(262, 102, 28, -Math.PI / 2, Math.PI * 1.15);
    g.stroke();
    g.strokeStyle = '#f472b6';
    g.beginPath();
    g.arc(262, 102, 28, Math.PI * 1.15, Math.PI * 1.5);
    g.stroke();
  });
}

function createGamingTvTex(track: <T extends { dispose(): void }>(x: T) => T) {
  return makeCanvas(track, 360, 180, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#130d2e');
    bg.addColorStop(0.55, '#2b1454');
    bg.addColorStop(1, '#0c1d3d');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f43f5e';
    g.beginPath();
    g.arc(w / 2, 76, 36, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#090e1f';
    g.fillRect(0, 98, w, h - 98);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 2;
    for (let y = 104; y < h; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * 16, 98);
      g.lineTo(w / 2 + i * 68, h);
      g.stroke();
    }
    g.fillStyle = '#fbbf24';
    g.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif';
    g.fillText('P1 9840', 16, 28);
    g.fillStyle = '#34d399';
    g.textAlign = 'right';
    g.fillText('P2 9620', w - 16, 28);
    g.textAlign = 'center';
    g.fillStyle = '#f8fafc';
    g.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
    g.fillText('NEON RACER · LIVE', w / 2, 166);
  });
}

function createVendingTex(track: <T extends { dispose(): void }>(x: T) => T) {
  return makeCanvas(track, 128, 220, (g, w, h) => {
    g.fillStyle = '#111829';
    g.fillRect(0, 0, w, h);
    const cols = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#ec4899'];
    for (let r = 0; r < 5; r++) {
      g.fillStyle = '#1e293b';
      g.fillRect(10, 16 + r * 36, w - 20, 26);
      for (let c = 0; c < 4; c++) {
        g.fillStyle = cols[(r + c) % cols.length]!;
        g.fillRect(16 + c * 24, 20 + r * 36, 16, 18);
      }
    }
    g.fillStyle = '#070b14';
    g.fillRect(16, h - 28, w - 32, 18);
  });
}

/** Tekstur papan display tematik khas masing-masing divisi (Keuangan, Operasional, Pemasaran, Analisis). */
function createDivisionBoardTex(
  track: <T extends { dispose(): void }>(x: T) => T,
  kind: 'keuangan' | 'operasional' | 'pemasaran' | 'analisis',
) {
  return makeCanvas(track, 320, 180, (g, w, h) => {
    g.fillStyle = '#0f1626';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    g.lineWidth = 1;
    for (let x = 24; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, 38);
      g.lineTo(x, h - 16);
      g.stroke();
    }

    if (kind === 'keuangan') {
      // Cashflow trend line + green/gold bars (tanpa nominal uang sesuai aturan)
      g.fillStyle = '#e9a825';
      g.fillRect(0, 0, w, 6);
      g.fillStyle = '#fde68a';
      g.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText('ARUS KAS & REKAP NOTA', 16, 28);
      const bars = [44, 62, 52, 78, 92, 84, 108];
      bars.forEach((bh, i) => {
        g.fillStyle = i % 2 === 0 ? '#10b981' : '#e9a825';
        g.fillRect(22 + i * 36, h - 22 - bh, 22, bh);
      });
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 3;
      g.beginPath();
      bars.forEach((bh, i) => {
        const px = 33 + i * 36;
        const py = h - 26 - bh;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      });
      g.stroke();
    } else if (kind === 'operasional') {
      // Kanban & Jadwal Pengiriman + Checklist Stok
      g.fillStyle = '#e4572e';
      g.fillRect(0, 0, w, 6);
      g.fillStyle = '#fed7aa';
      g.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText('JADWAL BOOKING & STOK', 16, 28);
      const cols = ['#e4572e', '#0ea5a4', '#22c55e'];
      for (let c = 0; c < 3; c++) {
        g.fillStyle = 'rgba(30, 41, 59, 0.85)';
        g.fillRect(16 + c * 98, 42, 88, 122);
        g.fillStyle = cols[c]!;
        g.fillRect(16 + c * 98, 42, 88, 6);
        for (let r = 0; r < 3; r++) {
          g.fillStyle = r === 0 && c === 0 ? '#fbbf24' : '#334155';
          g.fillRect(24 + c * 98, 58 + r * 34, 72, 24);
        }
      }
    } else if (kind === 'pemasaran') {
      // Creative Campaign Moodboard + Social Media Metrics
      g.fillStyle = '#ec4899';
      g.fillRect(0, 0, w, 6);
      g.fillStyle = '#fbcfe8';
      g.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText('KAMPANYE & KONTEN PROMO', 16, 28);
      const cards: [number, number, number, number, string][] = [
        [16, 44, 92, 62, '#ec4899'],
        [118, 44, 86, 62, '#3a86ff'],
        [214, 44, 90, 62, '#f43f5e'],
        [16, 114, 140, 48, '#a855f7'],
        [166, 114, 138, 48, '#14b8a6'],
      ];
      for (const [cx, cy, cw, ch, col] of cards) {
        g.fillStyle = col;
        g.fillRect(cx, cy, cw, ch);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.fillRect(cx + 8, cy + 8, cw - 16, 10);
        g.fillRect(cx + 8, cy + 24, cw * 0.55, 8);
      }
    } else {
      // Big Data Neural Network & Predictive Analytics Wall
      g.fillStyle = '#7c3aed';
      g.fillRect(0, 0, w, 6);
      g.fillStyle = '#ddd6fe';
      g.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
      g.fillText('AI ANALYTICS & PREDIKSI', 16, 28);
      const nodes: [number, number][] = [
        [46, 68], [46, 128], [132, 56], [132, 100], [132, 144], [220, 74], [220, 126], [282, 100],
      ];
      g.strokeStyle = 'rgba(139, 92, 246, 0.55)';
      g.lineWidth = 2;
      for (const [x1, y1] of nodes) {
        for (const [x2, y2] of nodes) {
          if (x2 > x1 && x2 - x1 < 105) {
            g.beginPath();
            g.moveTo(x1, y1);
            g.lineTo(x2, y2);
            g.stroke();
          }
        }
      }
      for (const [nx, ny] of nodes) {
        g.fillStyle = nx > 200 ? '#38bdf8' : '#a78bfa';
        g.beginPath();
        g.arc(nx, ny, 7, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

export function buildFuturisticOffice({ parent, enableLights, track }: BuildOfficeShellOptions): OfficeShell {
  const geo = <T extends BufferGeometry>(g: T) => track(g);
  const std = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => track(new MeshStandardMaterial(p));
  const add = (m: Mesh, x: number, y: number, z: number, p: Group = parent, cast = true, receive = true) => {
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    p.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, m: Material, x: number, y: number, z: number, p: Group = parent, cast = true, receive = true) =>
    add(new Mesh(geo(new BoxGeometry(w, h, d)), m), x, y, z, p, cast, receive);

  // ---------- Textured Architectural Materials ----------
  const slateFloorTex = createTileTexture(track, [74, 83, 100], 'rgba(18, 22, 32, 0.44)', [5, 4]);
  const hubFloorTex = createTileTexture(track, [86, 94, 114], 'rgba(22, 28, 42, 0.36)', [5, 3]);
  const ceramicFloorTex = createTileTexture(track, [138, 152, 174], 'rgba(35, 44, 60, 0.32)', [3, 3]);
  const wallPlasterTex = createWallPanelTex(track, [62, 74, 98]);
  const wallTealTex = createWallPanelTex(track, [48, 74, 92]);
  const wallIndigoTex = createWallPanelTex(track, [64, 58, 92]);
  const woodSlatTex = createWoodSlatTex(track);

  const baseSlabMat = std({ color: '#1e2433', roughness: 0.56, metalness: 0.3 });
  const chromeTrimMat = std({ color: '#9baac2', roughness: 0.42, metalness: 0.52 });
  const wallOuterMat = std({ color: '#8d9bb5', map: wallPlasterTex, roughness: 0.72, metalness: 0.08 });
  const wallInnerMat = std({ color: '#a0aec8', map: wallPlasterTex, roughness: 0.7, metalness: 0.08 });
  const wallAccentTeal = std({ color: '#9cb8c9', map: wallTealTex, roughness: 0.7, metalness: 0.08 });
  const wallAccentIndigo = std({ color: '#a8a2c8', map: wallIndigoTex, roughness: 0.7, metalness: 0.08 });
  const woodSlatMat = std({ color: '#ffffff', map: woodSlatTex, roughness: 0.65, metalness: 0.06 });
  const wallCapMat = std({ color: '#bccce3', roughness: 0.42, metalness: 0.38 });
  const frameDarkMat = std({ color: '#181e2c', roughness: 0.42, metalness: 0.55 });
  const doorWoodMat = std({ color: '#8f6747', roughness: 0.68, metalness: 0.08 });
  const cabinetMat = std({ color: '#1a202d', roughness: 0.48, metalness: 0.3 });
  const whiteDeviceMat = std({ color: '#dce4f0', roughness: 0.38, metalness: 0.14 });
  const woodAccentMat = std({ color: '#8f6b4b', roughness: 0.72, metalness: 0.05 });
  const glassPaneMat = std({
    color: '#bae6fd',
    emissive: '#38bdf8',
    emissiveIntensity: 0.09,
    roughness: 0.1,
    metalness: 0.12,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const ledWhiteMat = std({ color: '#eef6ff', emissive: '#b8dcff', emissiveIntensity: 1.35, roughness: 0.25 });
  const ledAccentMats: MeshStandardMaterial[] = [ledWhiteMat];

  // ---------- 1. SPACIOUS STEPPED DIORAMA PLATFORM (26m × 20m, ZERO CORRIDOR CONFLICTS!) ----------
  const baseFloorMat = std({ color: '#586278', map: slateFloorTex, roughness: 0.74, metalness: 0.04 });
  const hubFloorMat = std({ color: '#646f88', map: hubFloorTex, roughness: 0.72, metalness: 0.05 });
  const addWingSlab = (xA: number, xB: number, zA: number, zB: number, floorM: Material = baseFloorMat) => {
    const w = xB - xA;
    const d = zB - zA;
    const cx = (xA + xB) / 2;
    const cz = (zA + zB) / 2;
    add(new Mesh(geo(kotakBulat(w + 0.55, 0.52, d + 0.55, 0.18, 3)), baseSlabMat), cx, -0.36, cz, parent, false, true);
    add(new Mesh(geo(kotakBulat(w + 0.6, 0.075, d + 0.6, 0.18, 2)), chromeTrimMat), cx, -0.11, cz, parent, false, true);
    box(w, 0.1, d, floorM, cx, -0.05, cz, parent, false, true);
  };

  // Back Band Suites (Z: -9.4 .. -4.2, Pemimpin juts to -10.2) — ZERO overlapping floor slabs (fixes Toilet Z-fighting!)
  addWingSlab(-12.4, -7.0, -10.2, -4.2); // Ruang Pemimpin
  addWingSlab(-7.0, 11.6, -9.4, -4.2);   // Keuangan + Operasional + Pemasaran
  // Middle Band split cleanly so Toilet, Arsip, Hub & Analisis NEVER overlap at y = 0!
  addWingSlab(-12.4, 12.4, -4.2, -2.2, hubFloorMat); // North Corridor
  addWingSlab(-7.8, 7.8, -2.2, 4.4, hubFloorMat);    // Central Social Hub + West/East Walkways
  addWingSlab(-12.4, 12.4, 4.4, 6.0, hubFloorMat);   // South Corridor
  // Left Wing Facilities (Z: -2.2 .. +4.4)
  addWingSlab(-12.4, -7.8, -2.2, 1.0, std({ color: '#7e8fa8', map: ceramicFloorTex, roughness: 0.78, metalness: 0.02 })); // Toilet (matte ceramic, zero overlap!)
  addWingSlab(-12.4, -7.8, 1.0, 4.4); // Arsip & Gudang
  // Right Wing Analisis juts right to +12.8 (Z: -2.2 .. +4.4)
  addWingSlab(7.8, 12.8, -2.2, 4.4);
  // Front Band Wings (start at Z = +6.0, completely below South Corridor!)
  addWingSlab(-11.6, -6.2, 6.0, 9.4); // Print & Fotokopi (100% open!)
  addWingSlab(-6.2, 3.2, 6.0, 12.2);  // Ruang Meeting Boardroom Luas (9.4m × 6.2m, muat 10 orang super lega!)
  addWingSlab(3.2, 11.6, 6.0, 9.2);   // Teras Lounge Santai

  // Glowing Ring Walkway perimeter guide lines (100% empty walkways)
  const guideMat = std({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 0.3, roughness: 0.4 });
  ledAccentMats.push(guideMat);
  box(21.6, 0.012, 0.04, guideMat, 0, 0.008, FLOORPLAN.ringN, parent, false, false);
  box(21.6, 0.012, 0.04, guideMat, 0, 0.008, FLOORPLAN.ringS, parent, false, false);
  box(0.04, 0.012, 8.4, guideMat, FLOORPLAN.ringW, 0.008, 1.0, parent, false, false);
  box(0.04, 0.012, 8.4, guideMat, FLOORPLAN.ringE, 0.008, 1.0, parent, false, false);

  // ---------- Architectural Textured Walls, Wall Art, Shelves, Minimal Glass Accent & Doors ----------
  const T = 0.22;
  const solidWallX = (x: number, zA: number, zB: number, h = 2.5, mat: Material = wallInnerMat) => {
    const len = Math.abs(zB - zA);
    const cz = (zA + zB) / 2;
    box(T, h, len + T * 0.5, mat, x, h / 2, cz, parent, true, true);
    box(T + 0.03, 0.06, len + T * 0.6, wallCapMat, x, h + 0.03, cz, parent, false, true);
    box(T + 0.03, 0.12, len, frameDarkMat, x, 0.06, cz, parent, false, true);
  };
  const solidWallZ = (z: number, xA: number, xB: number, h = 2.5, mat: Material = wallInnerMat) => {
    const len = Math.abs(xB - xA);
    const cx = (xA + xB) / 2;
    box(len + T * 0.5, h, T, mat, cx, h / 2, z, parent, true, true);
    box(len + T * 0.6, 0.06, T + 0.03, wallCapMat, cx, h + 0.03, z, parent, false, true);
    box(len, 0.12, T + 0.03, frameDarkMat, cx, 0.06, z, parent, false, true);
  };

  /** Aksen jendela kaca kantor secukupnya (hanya dipasang di Ruang Pemimpin & Ruang Meeting). */
  const glassAccentZ = (z: number, xA: number, xB: number, h = 2.25) => {
    const len = Math.abs(xB - xA);
    const cx = (xA + xB) / 2;
    box(len, 0.85, T * 0.9, wallInnerMat, cx, 0.425, z, parent, true, true);
    box(len, 0.06, T, wallCapMat, cx, h + 0.03, z, parent, false, true);
    box(len, 0.055, 0.1, frameDarkMat, cx, h - 0.03, z, parent, true, true);
    box(len, 0.045, 0.09, frameDarkMat, cx, 0.86, z, parent, true, true);
    box(len - 0.06, h - 0.92, 0.035, glassPaneMat, cx, 0.86 + (h - 0.92) / 2, z, parent, false, false);
    const cols = Math.max(2, Math.round(len / 1.1));
    for (let i = 0; i <= cols; i++) {
      const mx = xA + (i / cols) * len;
      box(0.06, h - 0.85, 0.09, frameDarkMat, mx, 0.85 + (h - 0.85) / 2, z, parent, true, true);
    }
  };

  const openDoorZ = (cx: number, z: number, widthDoor = 1.55, h = 2.15, swingIn = -1) => {
    box(0.09, h, T + 0.02, frameDarkMat, cx - widthDoor / 2, h / 2, z, parent, true, true);
    box(0.09, h, T + 0.02, frameDarkMat, cx + widthDoor / 2, h / 2, z, parent, true, true);
    box(widthDoor + 0.1, 0.09, T + 0.02, frameDarkMat, cx, h, z, parent, true, true);
    const dg = new Group();
    dg.position.set(cx - widthDoor / 2 + 0.04, 0, z);
    dg.rotation.y = swingIn * 0.95;
    parent.add(dg);
    const leafW = Math.min(0.88, widthDoor - 0.14);
    box(leafW, h - 0.08, 0.05, doorWoodMat, leafW / 2, (h - 0.08) / 2, 0, dg);
    box(0.12, 0.03, 0.09, chromeTrimMat, leafW - 0.14, 0.98, 0, dg, false, false);
  };

  const openDoorX = (x: number, cz: number, widthDoor = 1.45, h = 2.15, swingDir = 1) => {
    box(T + 0.02, h, 0.09, frameDarkMat, x, h / 2, cz - widthDoor / 2, parent, true, true);
    box(T + 0.02, h, 0.09, frameDarkMat, x, h / 2, cz + widthDoor / 2, parent, true, true);
    box(T + 0.02, 0.09, widthDoor + 0.1, frameDarkMat, x, h, cz, parent, true, true);
    const dg = new Group();
    dg.position.set(x, 0, cz - widthDoor / 2 + 0.04);
    dg.rotation.y = swingDir * 0.95;
    parent.add(dg);
    const leafW = Math.min(0.86, widthDoor - 0.14);
    box(0.05, h - 0.08, leafW, doorWoodMat, 0, (h - 0.08) / 2, leafW / 2, dg);
    box(0.09, 0.03, 0.12, chromeTrimMat, 0, 0.98, leafW - 0.14, dg, false, false);
  };

  /** Lukisan poster modern berbingkai & rak hiasan dinding! */
  const hangArtZ = (x: number, y: number, z: number, palette: [string, string, string], w = 1.15, h = 0.76) => {
    const tex = createWallArtTex(track, palette);
    box(w + 0.08, h + 0.08, 0.05, frameDarkMat, x, y, z, parent, false, false);
    add(new Mesh(geo(new PlaneGeometry(w, h)), track(new MeshBasicMaterial({ map: tex }))), x, y, z + 0.032, parent, false, false);
  };

  const hangWallShelfZ = (x: number, y: number, z: number) => {
    box(1.1, 0.04, 0.24, woodAccentMat, x, y, z + 0.12, parent, true, true);
    box(0.08, 0.22, 0.16, std({ color: '#38bdf8', roughness: 0.5 }), x - 0.34, y + 0.13, z + 0.12, parent);
    box(0.08, 0.2, 0.16, std({ color: '#ec4899', roughness: 0.5 }), x - 0.24, y + 0.12, z + 0.12, parent);
    box(0.08, 0.24, 0.16, std({ color: '#fbbf24', roughness: 0.5 }), x - 0.14, y + 0.14, z + 0.12, parent);
    add(new Mesh(geo(new CylinderGeometry(0.08, 0.06, 0.14, 10)), whiteDeviceMat), x + 0.3, y + 0.09, z + 0.12, parent);
    add(new Mesh(geo(new SphereGeometry(0.11, 8, 8)), std({ color: '#3ea055', roughness: 0.6 })), x + 0.3, y + 0.22, z + 0.12, parent);
  };

  const mountSign = (label: string, accent: string, x: number, y: number, z: number, w = 1.65, rotY = 0) => {
    const tex = createSignTexture(track, label, accent);
    const g = new Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);
    box(w, 0.34, 0.05, cabinetMat, 0, 0, 0, g, false, false);
    add(new Mesh(geo(new PlaneGeometry(w - 0.06, 0.29)), track(new MeshBasicMaterial({ map: tex }))), 0, 0, 0.03, g, false, false);
  };

  const planterMat = std({ color: '#e5ebf4', roughness: 0.42, metalness: 0.06 });
  const soilMat = std({ color: '#2b2420', roughness: 0.95 });
  const leafDarkMat = std({ color: '#2e7d47', roughness: 0.65 });
  const leafBrightMat = std({ color: '#46a85e', roughness: 0.58 });
  const plant = (px: number, py: number, pz: number, s = 1) => {
    const g = new Group();
    g.position.set(px, py, pz);
    parent.add(g);
    add(new Mesh(geo(kotakBulat(0.42 * s, 0.44 * s, 0.42 * s, 0.05, 2)), planterMat), 0, 0.22 * s, 0, g);
    box(0.34 * s, 0.04 * s, 0.34 * s, soilMat, 0, 0.43 * s, 0, g, false, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = add(
        new Mesh(geo(new SphereGeometry(0.18 * s, 10, 8)), i % 2 === 0 ? leafDarkMat : leafBrightMat),
        Math.cos(a) * 0.14 * s,
        (0.68 + (i % 2) * 0.16) * s,
        Math.sin(a) * 0.14 * s,
        g,
      );
      leaf.scale.set(1.2, 0.65, 0.7);
      leaf.rotation.set(0.35, -a, 0.25);
    }
    add(new Mesh(geo(new SphereGeometry(0.16 * s, 10, 8)), leafBrightMat), 0, 0.94 * s, 0, g);
  };

  // ---------- 2. STEPPED OUTER PERIMETER WALLS + PANORAMIC CITY WINDOWS ----------
  const tallH = 3.2;
  const lowOuterH = 1.05;

  // Back outer textured walls
  solidWallZ(-10.2, -12.4, -7.0, tallH, wallAccentTeal);
  solidWallX(-7.0, -10.2, -9.4, tallH, wallOuterMat);
  solidWallZ(-9.4, -7.0, 11.6, tallH, wallOuterMat);
  box(5.0, 0.045, 0.04, ledWhiteMat, -9.7, tallH - 0.1, -10.07, parent, false, false);
  box(18.0, 0.045, 0.04, ledWhiteMat, 2.3, tallH - 0.1, -9.27, parent, false, false);

  // Right outer stepped walls
  solidWallX(11.6, -9.4, -4.2, 2.45, wallOuterMat);
  solidWallZ(-4.2, 11.6, 12.4, 2.2, wallOuterMat);
  solidWallX(12.4, -4.2, -2.2, 1.5, wallOuterMat);
  solidWallZ(-2.2, 12.4, 12.8, 1.65, wallOuterMat);
  solidWallX(12.8, -2.2, 4.4, 1.55, wallAccentIndigo);
  solidWallZ(4.4, 12.4, 12.8, 1.35, wallOuterMat);
  solidWallX(12.4, 4.4, 6.0, 1.15, wallOuterMat);
  solidWallZ(6.0, 11.6, 12.4, 1.15, wallOuterMat);
  solidWallX(11.6, 6.0, 9.2, lowOuterH, wallOuterMat);
  solidWallZ(9.2, 3.2, 11.6, lowOuterH, wallOuterMat);

  // Front stepped cutaway outer walls (spacious extended Boardroom to Z = 12.2!)
  solidWallX(3.2, 9.2, 12.2, 1.35, wallOuterMat);
  solidWallZ(12.2, -6.2, 3.2, 1.1, wallOuterMat);
  solidWallX(-6.2, 9.4, 12.2, 1.35, wallOuterMat);
  solidWallZ(9.4, -11.6, -6.2, lowOuterH, wallOuterMat);
  solidWallX(-11.6, 6.0, 9.4, 1.55, wallOuterMat);
  solidWallZ(6.0, -12.4, -11.6, 1.55, wallOuterMat);

  // Left tall wall with 2 panoramic city skyline windows
  solidWallX(-12.4, -10.2, -8.4, tallH, wallOuterMat);
  solidWallX(-12.4, -4.6, 1.2, tallH, wallOuterMat);
  solidWallX(-12.4, 4.5, 6.0, tallH, wallOuterMat);
  box(T, 0.46, 3.8, wallOuterMat, -12.4, tallH - 0.23, -6.5, parent, true, true);
  box(T, 0.28, 3.8, wallOuterMat, -12.4, 0.14, -6.5, parent, true, true);
  box(T + 0.03, 0.06, 3.8, wallCapMat, -12.4, tallH + 0.03, -6.5, parent, false, true);
  box(T, 0.46, 3.3, wallOuterMat, -12.4, tallH - 0.23, 2.85, parent, true, true);
  box(T, 0.28, 3.3, wallOuterMat, -12.4, 0.14, 2.85, parent, true, true);
  box(T + 0.03, 0.06, 3.3, wallCapMat, -12.4, tallH + 0.03, 2.85, parent, false, true);

  const cityDayTex = createCitySkylineTexture(track, 'day');
  const citySunsetTex = createCitySkylineTexture(track, 'sunset');
  const cityNightTex = createCitySkylineTexture(track, 'night');
  const windowGlassMat = std({
    color: '#ffffff',
    map: cityDayTex,
    emissive: '#6a96cc',
    emissiveMap: cityDayTex,
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.12,
  });
  const addSkylineWindow = (cz: number, winW: number) => {
    const winH = tallH - 0.74;
    const wp = add(new Mesh(geo(new PlaneGeometry(winW, winH)), windowGlassMat), -12.28, 0.28 + winH / 2, cz, parent, false, false);
    wp.rotation.y = Math.PI / 2;
    for (const off of [-winW / 2, -winW / 6, winW / 6, winW / 2]) {
      box(0.14, winH + 0.06, 0.075, frameDarkMat, -12.32, 0.28 + winH / 2, cz + off, parent, false, true);
    }
    box(0.14, 0.07, winW + 0.1, frameDarkMat, -12.32, 0.28, cz, parent, false, true);
    box(0.14, 0.07, winW + 0.1, frameDarkMat, -12.32, 0.28 + winH, cz, parent, false, true);
  };
  addSkylineWindow(-6.5, 3.7);
  addSkylineWindow(2.85, 3.2);

  // ---------- 3. BACK BAND WORK SUITES (Z: -9.4 .. -4.2) — TEXTURED WALLS + WALL ART! ----------
  // 3A. ★ RUANG PEMIMPIN — EXECUTIVE CEO SUITE (X: -12.4 .. -7.0, Z: -10.2 .. -4.2) ★
  solidWallX(-7.0, -9.4, -4.2, 2.55, wallInnerMat);
  // Tasteful frosted glass accent + textured wall + doorway x = -8.6 onto North Corridor
  glassAccentZ(-4.2, -12.3, -9.45, 2.25);
  openDoorZ(-8.6, -4.2, 1.55, 2.2, -1);
  solidWallZ(-4.2, -7.75, -7.0, 2.35, wallInnerMat);

  // Exclusive dark walnut parquet executive floor + gold-trimmed velvet CEO carpet
  const execWoodTex = createWoodSlatTex(track);
  execWoodTex.repeat.set(4, 4);
  const execFloorMat = std({ color: '#4d3a2c', map: execWoodTex, roughness: 0.72, metalness: 0.06 });
  const goldTrimMat = std({ color: '#e5b94c', emissive: '#7a5208', emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.78 });
  const leatherDarkMat = std({ color: '#171b26', roughness: 0.52, metalness: 0.14 });
  box(5.26, 0.026, 5.86, execFloorMat, -9.7, 0.014, -7.2, parent, false, true);
  // Plush charcoal-navy CEO rug with crisp gold border frame
  box(3.85, 0.02, 3.4, goldTrimMat, -9.8, 0.028, -7.0, parent, false, true);
  box(3.68, 0.024, 3.23, std({ color: '#161d2e', roughness: 0.9 }), -9.8, 0.03, -7.0, parent, false, true);

  // Grand back feature wall: fluted walnut wood slats framed in brushed brass + illuminated brand emblem
  box(4.65, 2.48, 0.05, goldTrimMat, -9.7, 1.72, -10.07, parent, false, true);
  box(4.52, 2.36, 0.06, woodSlatMat, -9.7, 1.72, -10.05, parent, false, true);
  const brandTex = createWallBrandTexture(track, KANTOR.nama);
  add(new Mesh(geo(new PlaneGeometry(3.2, 0.88)), track(new MeshBasicMaterial({ map: brandTex, transparent: true }))), -9.7, 2.08, -10.0, parent, false, false);
  mountSign('Ruang Pemimpin', '#f5b027', -9.7, 2.86, -10.0, 2.05);

  // Executive Walnut Credenza + Golden Trophies & Globe Award behind CEO desk
  box(3.5, 0.72, 0.48, std({ color: '#2b211c', roughness: 0.55, metalness: 0.1 }), -9.7, 0.36, -9.78, parent, true, true);
  box(3.54, 0.04, 0.52, goldTrimMat, -9.7, 0.73, -9.78, parent, false, true);
  box(3.4, 0.025, 0.03, std({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.2 }), -9.7, 0.76, -9.98, parent, false, false);
  // Golden Award Trophy Cup (left credenza)
  add(new Mesh(geo(new CylinderGeometry(0.11, 0.13, 0.06, 12)), cabinetMat), -10.65, 0.78, -9.76, parent);
  add(new Mesh(geo(new CylinderGeometry(0.035, 0.045, 0.14, 10)), goldTrimMat), -10.65, 0.88, -9.76, parent);
  add(new Mesh(geo(new CylinderGeometry(0.11, 0.06, 0.16, 12)), goldTrimMat), -10.65, 1.0, -9.76, parent);
  // Executive Desk Globe (right credenza)
  add(new Mesh(geo(new CylinderGeometry(0.09, 0.11, 0.04, 12)), goldTrimMat), -8.85, 0.77, -9.76, parent);
  add(new Mesh(geo(new CylinderGeometry(0.02, 0.02, 0.14, 8)), goldTrimMat), -8.85, 0.85, -9.76, parent);
  add(new Mesh(geo(new SphereGeometry(0.14, 14, 12)), std({ color: '#2563eb', roughness: 0.38, metalness: 0.2 })), -8.85, 0.99, -9.76, parent);
  // Framed Awards / Certificates on East Wall of CEO Suite (facing -X)
  for (const cz of [-8.1, -6.5]) {
    box(0.04, 0.64, 0.86, goldTrimMat, -7.12, 1.56, cz, parent, false, false);
    const cert = add(new Mesh(geo(new PlaneGeometry(0.76, 0.54)), track(new MeshBasicMaterial({ map: createWallArtTex(track, ['#f5b027', '#1e293b', '#fde68a']) }))), -7.145, 1.56, cz, parent, false, false);
    cert.rotation.y = -Math.PI / 2;
  }

  // 2 Executive Leather Guest Chairs in front of Bima's desk (facing -Z toward the CEO!)
  for (const gx of [-10.32, -9.28]) {
    const gChair = new Group();
    gChair.position.set(gx, 0, -5.85);
    parent.add(gChair);
    box(0.52, 0.08, 0.5, leatherDarkMat, 0, 0.44, 0, gChair);
    box(0.5, 0.52, 0.08, leatherDarkMat, 0, 0.72, 0.22, gChair);
    box(0.05, 0.24, 0.46, goldTrimMat, -0.25, 0.58, 0.02, gChair);
    box(0.05, 0.24, 0.46, goldTrimMat, 0.25, 0.58, 0.02, gChair);
    for (const [lx, lz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]] as const) {
      box(0.04, 0.42, 0.04, goldTrimMat, lx, 0.21, lz, gChair);
    }
  }

  // Tall Executive Bookcase + Warm Brass Floor Lamp + Lush Corner Plants
  const shelfG = new Group();
  shelfG.position.set(-11.75, 0, -9.55);
  parent.add(shelfG);
  box(0.95, 2.05, 0.46, std({ color: '#2b211c', roughness: 0.6 }), 0, 1.025, 0, shelfG);
  const bCols = ['#f5b027', '#e2e8f0', '#38bdf8', '#34d399', '#cbd5e1'];
  for (let row = 0; row < 4; row++) {
    const sy = 0.34 + row * 0.44;
    box(0.88, 0.025, 0.38, goldTrimMat, 0, sy - 0.14, 0, shelfG, false, true);
    for (let i = 0; i < 5; i++) box(0.11, 0.26, 0.22, std({ color: bCols[(i + row) % bCols.length]!, roughness: 0.55 }), -0.32 + i * 0.16, sy, 0.03, shelfG);
  }
  // Tall brass executive standing lamp in corner
  add(new Mesh(geo(new CylinderGeometry(0.16, 0.18, 0.04, 14)), goldTrimMat), -11.75, 0.02, -5.0, parent);
  add(new Mesh(geo(new CylinderGeometry(0.025, 0.03, 1.72, 10)), goldTrimMat), -11.75, 0.88, -5.0, parent);
  add(new Mesh(geo(new CylinderGeometry(0.16, 0.24, 0.28, 16)), std({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0.85, roughness: 0.4 })), -11.75, 1.78, -5.0, parent, false, false);
  if (enableLights) {
    const ceoLight = new PointLight('#ffe4b8', 1.15, 10.5, 1.6);
    ceoLight.position.set(-9.7, 3.1, -7.2);
    parent.add(ceoLight);
  }
  plant(-7.5, 0, -9.55, 1.05);
  plant(-7.45, 0, -4.85, 0.88);

  // Textured dividers & textured front walls (NO glass aquarium!) for Keuangan, Operasional & Pemasaran
  solidWallX(-0.8, -9.4, -4.2, 2.55, wallInnerMat);
  solidWallX(4.8, -9.4, -4.2, 2.55, wallInnerMat);

  // Keuangan front textured wall + open door x = -3.9 + framed wall art on corridor side!
  solidWallZ(-4.2, -7.0, -4.75, 2.25, wallInnerMat);
  openDoorZ(-3.9, -4.2, 1.55, 2.15, -1);
  solidWallZ(-4.2, -3.05, -0.8, 2.25, wallInnerMat);
  hangArtZ(-5.9, 1.45, -4.06, ['#f59e0b', '#38bdf8', '#fde68a']);
  hangArtZ(-1.9, 1.45, -4.06, ['#34d399', '#6366f1', '#f8fafc']);

  // Operasional front textured wall + open door x = +2.0 + wall shelf & art!
  solidWallZ(-4.2, -0.8, 1.15, 2.25, wallInnerMat);
  openDoorZ(2.0, -4.2, 1.55, 2.15, -1);
  solidWallZ(-4.2, 2.85, 4.8, 2.25, wallInnerMat);
  hangWallShelfZ(0.15, 1.25, -4.08);
  hangArtZ(3.85, 1.45, -4.06, ['#f97316', '#38bdf8', '#fef08a']);

  // Pemasaran front textured wall + open door x = +8.2 + colorful creative art!
  solidWallZ(-4.2, 4.8, 7.35, 2.25, wallInnerMat);
  openDoorZ(8.2, -4.2, 1.55, 2.15, -1);
  solidWallZ(-4.2, 9.05, 11.6, 2.25, wallInnerMat);
  hangArtZ(6.05, 1.45, -4.06, ['#ec4899', '#a78bfa', '#38bdf8']);
  hangWallShelfZ(10.3, 1.25, -4.08);

  // ---------- 3B. DEKORASI TEMATIK KHAS PERAN TIAP DIVISI (Keuangan, Operasional, Pemasaran, Analisis) ----------
  const mountDivisionBoardZ = (kind: 'keuangan' | 'operasional' | 'pemasaran' | 'analisis', x: number, y: number, z: number, w = 1.65, h = 0.96) => {
    const tex = createDivisionBoardTex(track, kind);
    box(w + 0.08, h + 0.08, 0.05, cabinetMat, x, y, z, parent, false, false);
    add(new Mesh(geo(new PlaneGeometry(w, h)), track(new MeshBasicMaterial({ map: tex }))), x, y, z + 0.032, parent, false, false);
  };

  // 1) DIVISI KEUANGAN (Kasir, Akuntan, Penagih — X: -7.0 .. -0.8, Z: -9.4 .. -4.2)
  // Papan LED Arus Kas & Rekap Nota di dinding belakang
  mountDivisionBoardZ('keuangan', -3.9, 1.68, -9.24, 1.85, 1.02);
  // Brankas Baja Keuangan (Safe Vault + Roda Kombinasi Emas + Lampu Status Hijau) di sudut kanan-depan
  const safeG = new Group();
  safeG.position.set(-1.38, 0, -5.0);
  parent.add(safeG);
  box(0.76, 0.96, 0.68, std({ color: '#1e2536', roughness: 0.42, metalness: 0.62 }), 0, 0.48, 0, safeG);
  box(0.64, 0.84, 0.04, std({ color: '#293247', roughness: 0.38, metalness: 0.55 }), 0, 0.48, -0.35, safeG);
  const wheel = add(new Mesh(geo(new TorusGeometry(0.11, 0.022, 8, 16)), goldTrimMat), 0.04, 0.52, -0.38, safeG);
  wheel.castShadow = false;
  box(0.08, 0.04, 0.03, std({ color: '#10b981', emissive: '#10b981', emissiveIntensity: 1.2 }), -0.18, 0.74, -0.38, safeG, false, false);
  // Lemari Filing Cabinet & Binder Rekap Nota di sudut kiri-belakang (dekat Kasir)
  box(0.56, 1.48, 0.52, cabinetMat, -6.45, 0.74, -8.92, parent);
  for (const dy of [0.28, 0.66, 1.04, 1.32]) {
    box(0.46, 0.025, 0.03, goldTrimMat, -6.45, dy, -8.65, parent, false, false);
  }
  // Tumpukan map ledger warna-warni di atas brankas
  box(0.34, 0.06, 0.26, std({ color: '#e9a825', roughness: 0.6 }), -1.38, 0.99, -5.0, parent);
  box(0.32, 0.06, 0.24, std({ color: '#2a9d8f', roughness: 0.6 }), -1.38, 1.05, -5.0, parent).rotation.y = 0.14;

  // 2) DIVISI OPERASIONAL (Gudang, Penjadwal — X: -0.8 .. +4.8, Z: -9.4 .. -4.2)
  // Papan Kanban Jadwal Booking & Checklist Stok di dinding belakang tengah
  mountDivisionBoardZ('operasional', 2.0, 1.68, -9.24, 1.85, 1.02);
  // Rak Mini Sampel Stok & Kardus Paket di sudut kiri-belakang (dekat Gudang)
  const opBox1 = std({ color: '#c48f5a', roughness: 0.82 });
  const opBox2 = std({ color: '#d4a373', roughness: 0.82 });
  const opTape = std({ color: '#f1e4cf', roughness: 0.75 });
  box(0.74, 1.56, 0.44, cabinetMat, -0.25, 0.78, -8.95, parent);
  for (const ry of [0.42, 0.92, 1.42]) {
    box(0.66, 0.03, 0.38, chromeTrimMat, -0.25, ry, -8.95, parent, false, true);
    box(0.26, 0.24, 0.26, opBox1, -0.4, ry + 0.14, -8.94, parent);
    box(0.24, 0.2, 0.24, opBox2, -0.08, ry + 0.12, -8.94, parent);
  }
  // Tumpukan Paket Siap Kirim + Troli Dorong Mini di sudut kanan-depan
  box(0.46, 0.36, 0.42, opBox1, 4.18, 0.18, -4.95, parent);
  box(0.47, 0.04, 0.08, opTape, 4.18, 0.37, -4.95, parent);
  box(0.34, 0.28, 0.34, opBox2, 4.18, 0.5, -4.95, parent).rotation.y = 0.2;
  box(0.12, 0.04, 0.08, std({ color: '#e4572e', roughness: 0.5 }), 4.18, 0.65, -4.95, parent);
  // Jam Dinding Operasional Bulat di dinding belakang kanan (dekat Penjadwal)
  add(new Mesh(geo(new CylinderGeometry(0.24, 0.24, 0.05, 18)), cabinetMat), 4.05, 1.92, -9.24, parent).rotation.x = Math.PI / 2;
  add(new Mesh(geo(new CylinderGeometry(0.2, 0.2, 0.055, 18)), whiteDeviceMat), 4.05, 1.92, -9.23, parent, false, false).rotation.x = Math.PI / 2;
  box(0.025, 0.12, 0.02, std({ color: '#0ea5a4' }), 4.05, 1.96, -9.2, parent, false, false);
  box(0.09, 0.025, 0.02, std({ color: '#e4572e' }), 4.09, 1.92, -9.2, parent, false, false);

  // 3) DIVISI PEMASARAN (Copywriter, Promo, Balas Chat — X: +4.8 .. +11.6, Z: -9.4 .. -4.2)
  // Papan Moodboard Kampanye & Konten Promo di dinding belakang tengah
  mountDivisionBoardZ('pemasaran', 8.2, 1.68, -9.24, 1.9, 1.04);
  // Studio Ring Light + Tripod untuk bikin konten sosial media di sudut kanan-depan!
  const ringG = new Group();
  ringG.position.set(10.72, 0, -5.05);
  ringG.rotation.y = -0.6;
  parent.add(ringG);
  for (const ang of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    const leg = box(0.035, 0.56, 0.035, frameDarkMat, Math.cos(ang) * 0.16, 0.24, Math.sin(ang) * 0.16, ringG);
    leg.rotation.z = Math.cos(ang) * 0.35;
    leg.rotation.x = -Math.sin(ang) * 0.35;
  }
  add(new Mesh(geo(new CylinderGeometry(0.024, 0.028, 1.18, 10)), frameDarkMat), 0, 0.98, 0, ringG);
  const ringGlowMat = std({ color: '#fff1f2', emissive: '#fbcfe8', emissiveIntensity: 1.55, roughness: 0.2 });
  add(new Mesh(geo(new TorusGeometry(0.24, 0.036, 10, 24)), ringGlowMat), 0, 1.66, 0, ringG, false, false);
  // Smartphone holder di tengah ring light
  box(0.07, 0.12, 0.025, cabinetMat, 0, 1.64, 0.02, ringG);
  // Rak Display Produk Sampel Foto Konten di sudut kiri-belakang (dekat Copywriter)
  box(0.62, 1.46, 0.44, cabinetMat, 5.38, 0.73, -8.95, parent);
  const prodCols = ['#ec4899', '#38bdf8', '#fbbf24', '#a855f7'];
  for (let row = 0; row < 3; row++) {
    const py = 0.42 + row * 0.42;
    box(0.54, 0.025, 0.36, chromeTrimMat, 5.38, py, -8.95, parent, false, true);
    for (let k = 0; k < 3; k++) {
      add(new Mesh(geo(new CylinderGeometry(0.055, 0.055, 0.16, 10)), std({ color: prodCols[(row + k) % prodCols.length]!, roughness: 0.35 })), 5.22 + k * 0.16, py + 0.1, -8.94, parent);
    }
  }
  // Poster Kampanye Berbingkai di dinding kanan Pemasaran (x = 11.46, menghadap -X)
  const promoArt = add(new Mesh(geo(new PlaneGeometry(1.18, 0.76)), track(new MeshBasicMaterial({ map: createWallArtTex(track, ['#ec4899', '#f43f5e', '#fde047']) }))), 11.45, 1.48, -6.55, parent, false, false);
  promoArt.rotation.y = -Math.PI / 2;
  box(0.05, 0.84, 1.26, frameDarkMat, 11.48, 1.48, -6.55, parent, false, false);

  // Analisis (Right Wing, Z: -2.2 .. +4.4) — Textured wall with West doorway z = +1.1!
  solidWallZ(-2.2, 7.8, 12.8, 2.3, wallAccentIndigo);
  solidWallX(7.8, -2.2, 0.25, 2.25, wallInnerMat);
  openDoorX(7.8, 1.1, 1.55, 2.15, 1);
  solidWallX(7.8, 1.95, 4.4, 2.25, wallInnerMat);
  solidWallZ(4.4, 7.8, 12.8, 2.0, wallInnerMat);

  // Build 4 Dynamic Division visuals (Floors, Rugs, LED Bars, Dynamic AKTIF/TERKUNCI Wall Signs, Lock Overlays)
  const rooms: RoomVisual[] = RUANGAN.map((r) => {
    const rw = r.x1 - r.x0;
    const rd = r.z1 - r.z0;
    const rx = (r.x0 + r.x1) / 2;
    const rz = (r.z0 + r.z1) / 2;
    const floorMat = std({ color: '#6b7488', map: slateFloorTex, roughness: 0.72, metalness: 0.05 });
    box(rw - 0.16, 0.024, rd - 0.16, floorMat, rx, 0.012, rz, parent, false, true);

    const rugMat = std({ color: '#242a38', roughness: 0.86, metalness: 0.04 });
    const rugMesh = box(Math.min(rw - 1.1, 4.6), 0.016, Math.min(rd - 1.2, 3.6), rugMat, rx, 0.026, rz, parent, false, true);

    const ledMat = std({ color: r.karpet, emissive: r.karpet, emissiveIntensity: 0.9, roughness: 0.25 });
    if (r.key === 'analisis') {
      box(0.06, 0.024, rd - 0.8, ledMat, r.x0 + 0.22, 0.028, rz, parent, false, false);
    } else {
      box(rw - 0.8, 0.024, 0.06, ledMat, rx, 0.028, r.z1 - 0.22, parent, false, false);
    }

    const signTexOpen = createSignTexture(track, r.label, r.karpet, 'AKTIF');
    const signTexLocked = createSignTexture(track, r.label, r.karpet, 'TERKUNCI');
    const signMat = track(new MeshBasicMaterial({ map: signTexOpen }));
    const signZ = r.key === 'analisis' ? -2.04 : -9.24;
    const signY = r.key === 'analisis' ? 1.85 : 2.75;
    box(2.05, 0.4, 0.05, cabinetMat, rx, signY, signZ, parent, false, false);
    add(new Mesh(geo(new PlaneGeometry(1.96, 0.34)), signMat), rx, signY, signZ + 0.03, parent, false, false);

    const lockMat = std({ color: '#0c101b', transparent: true, opacity: 0.64, roughness: 0.9, depthWrite: false });
    const lockOverlay = box(rw - 0.22, 0.036, rd - 0.22, lockMat, rx, 0.038, rz, parent, false, false);
    lockOverlay.visible = false;

    let roomLight: PointLight | null = null;
    if (enableLights) {
      roomLight = new PointLight('#d8eaff', 0.85, 11.5, 1.8);
      roomLight.position.set(rx, 3.0, rz);
      parent.add(roomLight);
    }

    return {
      key: r.key,
      label: r.label,
      accent: r.karpet,
      floorMat,
      ledMat,
      signMat,
      signTexOpen,
      signTexLocked,
      lockOverlay,
      rugMesh,
      roomLight,
    };
  });

  // 4) DIVISI ANALISIS (Analis AI — X: +7.8 .. +12.8, Z: -2.2 .. +4.4): Dual Server Racks + Big Data Analytics Wall + 3D Hologram Pedestal!
  const coreLedMat = std({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.35, roughness: 0.25 });
  const violetLedMat = std({ color: '#a78bfa', emissive: '#7c3aed', emissiveIntensity: 1.35, roughness: 0.25 });
  ledAccentMats.push(coreLedMat, violetLedMat);
  for (const [sx, sz, ledM] of [[12.0, -1.25, coreLedMat], [12.0, 2.55, violetLedMat]] as const) {
    const coreG = new Group();
    coreG.position.set(sx, 0, sz);
    parent.add(coreG);
    box(0.58, 1.78, 0.58, cabinetMat, 0, 0.89, 0, coreG);
    box(0.61, 0.04, 0.61, chromeTrimMat, 0, 1.8, 0, coreG, false, true);
    for (const ly of [0.35, 0.74, 1.12, 1.48]) box(0.6, 0.035, 0.6, ledM, 0, ly, 0, coreG, false, false);
  }
  // Layar Big Data Analytics Wall di dinding timur ruang Analisis (menghadap -X)
  const anaBoardTex = createDivisionBoardTex(track, 'analisis');
  box(0.06, 1.12, 2.15, cabinetMat, 12.64, 1.18, 0.65, parent, false, false);
  const anaScreen = add(new Mesh(geo(new PlaneGeometry(2.02, 1.0)), track(new MeshBasicMaterial({ map: anaBoardTex }))), 12.59, 1.18, 0.65, parent, false, false);
  anaScreen.rotation.y = -Math.PI / 2;
  // Pedestal Hologram Grafik 3D Melayang di sudut selatan-barat ruang Analisis (x = 8.75, z = 3.55)
  const holoG = new Group();
  holoG.position.set(8.75, 0, 3.55);
  parent.add(holoG);
  add(new Mesh(geo(new CylinderGeometry(0.32, 0.38, 0.72, 16)), cabinetMat), 0, 0.36, 0, holoG);
  add(new Mesh(geo(new CylinderGeometry(0.34, 0.34, 0.04, 16)), violetLedMat), 0, 0.74, 0, holoG, false, false);
  box(0.08, 0.22, 0.08, coreLedMat, -0.14, 0.92, 0, holoG, false, false);
  box(0.08, 0.36, 0.08, violetLedMat, 0, 0.99, 0, holoG, false, false);
  box(0.08, 0.48, 0.08, std({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 1.2 }), 0.14, 1.05, 0, holoG, false, false);
  plant(12.0, 0, 3.65, 0.9);
  plant(10.8, 0, -8.7, 0.85);

  // ---------- 4. ★ CENTRAL SOCIAL HUB (X: -5.6 .. +5.6, Z: -1.6 .. +3.6) ★ ----------
  box(11.8, 0.018, 5.6, std({ color: '#202636', roughness: 0.86 }), 0, 0.015, 1.0, parent, false, true);
  box(11.86, 0.02, 0.04, std({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 0.45 }), 0, 0.018, 3.8, parent, false, false);

  // 4A. WEST HUB: 🎮 AREA GAME & NONTON TV (Wood-Slat Feature Wall + Giant Gaming TV + 3 Bean Bags!)
  const tvStandX = -5.2;
  // Low fluted wood-slat TV backdrop panel (super aesthetic!)
  box(0.14, 1.95, 3.2, woodSlatMat, tvStandX - 0.26, 0.975, 1.0, parent, true, true);
  box(0.16, 0.05, 3.24, wallCapMat, tvStandX - 0.26, 1.97, 1.0, parent, false, true);
  box(0.54, 0.54, 2.8, cabinetMat, tvStandX, 0.27, 1.0, parent, true, true);
  box(0.56, 0.03, 2.84, chromeTrimMat, tvStandX, 0.55, 1.0, parent, false, true);
  box(0.08, 1.3, 2.45, frameDarkMat, tvStandX - 0.14, 1.32, 1.0, parent);
  const gameTv = add(new Mesh(geo(new PlaneGeometry(2.32, 1.18)), track(new MeshBasicMaterial({ map: createGamingTvTex(track) }))), tvStandX - 0.09, 1.32, 1.0, parent, false, false);
  gameTv.rotation.y = Math.PI / 2;
  box(0.32, 0.12, 0.42, whiteDeviceMat, tvStandX + 0.06, 0.63, 1.65, parent);
  box(0.33, 0.025, 0.43, coreLedMat, tvStandX + 0.06, 0.64, 1.65, parent, false, false);
  // 3 Plump Colorful Bean Bags facing the Gaming TV (-X)! (Slide together into a cozy huddle during night sleep!)
  const beanDaySpots: [number, number, string][] = [
    [-2.85, -0.3, '#ec4899'],
    [-2.55, 1.0, '#38bdf8'],
    [-2.85, 2.3, '#f59e0b'],
  ];
  const beanNightSpots: [number, number][] = [
    [-2.68, 0.14],
    [-2.62, 1.0],
    [-2.68, 1.86],
  ];
  const beanMeshes: Mesh[] = [];
  for (const [bx, bz, col] of beanDaySpots) {
    const bb = add(new Mesh(geo(new SphereGeometry(0.46, 16, 12)), std({ color: col, roughness: 0.82 })), bx, 0.28, bz, parent);
    bb.scale.set(1.15, 0.65, 1.15);
    beanMeshes.push(bb);
  }

  // 4B. CENTER HUB: 💬 SOFA LINGKAR CERITA & NGOBROL (Wide 1.2m clear front aisles so ZERO clipping!)
  const sofaMat = std({ color: '#2b3244', roughness: 0.8 });
  const sofaDarkMat = std({ color: '#1c2230', roughness: 0.75 });
  // North Sofa (z = -0.95, backrest at -1.26, facing +Z)
  box(2.35, 0.36, 0.76, sofaMat, 0.55, 0.2, -0.95, parent);
  box(2.35, 0.48, 0.18, sofaDarkMat, 0.55, 0.6, -1.26, parent);
  box(0.16, 0.48, 0.76, sofaDarkMat, -0.55, 0.34, -0.95, parent);
  box(0.16, 0.48, 0.76, sofaDarkMat, 1.65, 0.34, -0.95, parent);
  box(0.26, 0.22, 0.12, std({ color: '#ec4899', roughness: 0.75 }), -0.1, 0.5, -1.06, parent);
  box(0.26, 0.22, 0.12, std({ color: '#38bdf8', roughness: 0.75 }), 1.2, 0.5, -1.06, parent);
  // South Sofa (z = +2.95, backrest at +3.26, facing -Z)
  box(2.35, 0.36, 0.76, sofaMat, 0.55, 0.2, 2.95, parent);
  box(2.35, 0.48, 0.18, sofaDarkMat, 0.55, 0.6, 3.26, parent);
  box(0.16, 0.48, 0.76, sofaDarkMat, -0.55, 0.34, 2.95, parent);
  box(0.16, 0.48, 0.76, sofaDarkMat, 1.65, 0.34, 2.95, parent);
  box(0.26, 0.22, 0.12, std({ color: '#a78bfa', roughness: 0.75 }), -0.1, 0.5, 3.06, parent);
  box(0.26, 0.22, 0.12, std({ color: '#34d399', roughness: 0.75 }), 1.2, 0.5, 3.06, parent);
  // Central Coffee Table (x = 0.55, z = +1.0) — generous 1.2m clear aisle on BOTH sides!
  box(1.45, 0.06, 0.76, cabinetMat, 0.55, 0.32, 1.0, parent);
  for (const [tx, tz] of [[-0.08, 0.7], [1.18, 0.7], [-0.08, 1.3], [1.18, 1.3]] as const) {
    box(0.05, 0.3, 0.05, chromeTrimMat, tx, 0.15, tz, parent);
  }
  add(new Mesh(geo(new CylinderGeometry(0.05, 0.045, 0.09, 10)), whiteDeviceMat), 0.18, 0.39, 0.96, parent);
  add(new Mesh(geo(new CylinderGeometry(0.05, 0.045, 0.09, 10)), whiteDeviceMat), 0.96, 0.39, 1.08, parent);
  plant(0.55, 0.35, 1.0, 0.34);

  // 4C. EAST HUB: ☕ PANTRY & 🍱 MINI KANTIN (X: +2.6 .. +5.6)
  box(2.3, 0.88, 0.64, cabinetMat, 3.95, 0.44, -1.2, parent);
  box(2.34, 0.05, 0.68, std({ color: '#cbd5e1', roughness: 0.45, metalness: 0.18 }), 3.95, 0.9, -1.2, parent);
  box(0.46, 0.03, 0.36, std({ color: '#64748b', roughness: 0.35, metalness: 0.6 }), 3.2, 0.935, -1.2, parent);
  box(0.04, 0.22, 0.04, chromeTrimMat, 3.2, 1.03, -1.39, parent);
  box(0.5, 0.32, 0.36, whiteDeviceMat, 3.92, 1.08, -1.21, parent);
  box(0.32, 0.2, 0.02, std({ color: '#111827', roughness: 0.2 }), 3.86, 1.08, -1.02, parent);
  box(0.09, 0.05, 0.02, std({ color: '#34d399', emissive: '#34d399', emissiveIntensity: 1.0 }), 4.08, 1.13, -1.02, parent, false, false);
  box(0.36, 0.4, 0.3, std({ color: '#1e2433', roughness: 0.3, metalness: 0.6 }), 4.65, 1.12, -1.21, parent);
  const dispG = new Group();
  dispG.position.set(2.52, 0, -1.2);
  parent.add(dispG);
  box(0.4, 0.9, 0.4, whiteDeviceMat, 0, 0.45, 0, dispG);
  const gallonMat = std({ color: '#4da8ff', emissive: '#1e64b8', emissiveIntensity: 0.25, roughness: 0.15, transparent: true, opacity: 0.82 });
  add(new Mesh(geo(new CylinderGeometry(0.15, 0.15, 0.4, 16)), gallonMat), 0, 1.12, 0, dispG);
  box(0.7, 1.88, 0.66, std({ color: '#94a3b8', roughness: 0.38, metalness: 0.5 }), 5.35, 0.94, -1.16, parent);
  const vendTex = createVendingTex(track);
  box(0.68, 1.88, 0.82, cabinetMat, 5.35, 0.94, 0.45, parent);
  const vendFace = add(new Mesh(geo(new PlaneGeometry(0.68, 1.45)), track(new MeshBasicMaterial({ map: vendTex }))), 5.0, 1.04, 0.45, parent, false, false);
  vendFace.rotation.y = -Math.PI / 2;
  // Kantin Dining Table + 4 Stools + Lunch Trays
  const stoolMat = std({ color: '#2b3244', roughness: 0.6 });
  box(1.7, 0.06, 0.98, woodAccentMat, 3.95, 0.74, 2.15, parent);
  box(0.09, 0.72, 0.09, chromeTrimMat, 3.95, 0.36, 2.15, parent);
  box(0.54, 0.04, 0.54, chromeTrimMat, 3.95, 0.02, 2.15, parent);
  box(0.36, 0.02, 0.24, std({ color: '#38bdf8', roughness: 0.5 }), 3.52, 0.785, 2.0, parent);
  box(0.36, 0.02, 0.24, std({ color: '#fbbf24', roughness: 0.5 }), 4.38, 0.785, 2.3, parent);
  for (const [sx, sz] of [[3.5, 1.42], [4.4, 1.42], [3.5, 2.9], [4.4, 2.9]] as const) {
    add(new Mesh(geo(new CylinderGeometry(0.18, 0.18, 0.06, 14)), stoolMat), sx, 0.46, sz, parent);
    add(new Mesh(geo(new CylinderGeometry(0.035, 0.04, 0.44, 10)), chromeTrimMat), sx, 0.22, sz, parent);
  }
  plant(-5.2, 0, -1.2, 0.78);
  plant(-5.2, 0, 3.2, 0.78);

  // ---------- 5. LEFT WING FACILITIES (Z: -2.2 .. +4.4) — ZERO CONFLICT WITH PEMIMPIN OR PRINT! ----------
  solidWallZ(-2.2, -12.4, -7.8, 2.25, wallInnerMat);
  solidWallZ(1.0, -12.4, -7.8, 2.25, wallInnerMat);
  solidWallZ(4.4, -12.4, -7.8, 2.0, wallInnerMat);

  // 5A. TOILET / RESTROOM (X: -12.4 .. -7.8, Z: -2.2 .. +1.0) — East doorway z = -0.6
  solidWallX(-7.8, -2.2, -1.35, 2.25, wallInnerMat);
  openDoorX(-7.8, -0.6, 1.45, 2.15, -1);
  solidWallX(-7.8, 0.15, 1.0, 2.25, wallInnerMat);
  mountSign('Toilet / WC', '#94a3b8', -10.1, 1.9, -2.05, 1.65);
  const stallWall = std({ color: '#334155', roughness: 0.55 });
  const porcelainMat = std({ color: '#f1f5f9', roughness: 0.3, metalness: 0.05 });
  for (const sz of [-1.45, 0.2]) {
    box(1.45, 1.28, 0.08, stallWall, -11.45, 0.64, sz + 0.58, parent);
    box(0.06, 1.2, 1.05, std({ color: '#475569', roughness: 0.45 }), -10.7, 0.62, sz, parent);
    box(0.18, 0.52, 0.36, porcelainMat, -12.05, 0.36, sz, parent);
    add(new Mesh(geo(new CylinderGeometry(0.18, 0.14, 0.34, 14)), porcelainMat), -11.78, 0.18, sz, parent);
  }
  box(1.55, 0.78, 0.48, cabinetMat, -9.4, 0.39, -1.82, parent);
  box(1.58, 0.05, 0.52, porcelainMat, -9.4, 0.8, -1.82, parent);
  for (const wx of [-9.76, -9.04]) {
    add(new Mesh(geo(new CylinderGeometry(0.16, 0.13, 0.06, 14)), std({ color: '#cbd5e1', roughness: 0.3 })), wx, 0.84, -1.8, parent);
    box(0.03, 0.14, 0.03, chromeTrimMat, wx, 0.89, -1.98, parent);
  }
  box(1.4, 0.48, 0.03, std({ color: '#bae6fd', emissive: '#60a5fa', emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.75 }), -9.4, 1.22, -2.06, parent, false, false);

  // 5B. RUANG ARSIP & GUDANG (X: -12.4 .. -7.8, Z: +1.0 .. +4.4) — East doorway z = +2.7
  solidWallX(-7.8, 1.0, 1.95, 2.2, wallInnerMat);
  openDoorX(-7.8, 2.7, 1.45, 2.1, -1);
  solidWallX(-7.8, 3.45, 4.4, 2.2, wallInnerMat);
  mountSign('Arsip & Gudang', '#f59e0b', -10.1, 1.9, 1.15, 1.85);
  const rackMetal = std({ color: '#475569', roughness: 0.45, metalness: 0.6 });
  const boxBrown1 = std({ color: '#b8834d', roughness: 0.82 });
  const boxBrown2 = std({ color: '#c99660', roughness: 0.82 });
  const tapeMat = std({ color: '#e6d6bc', roughness: 0.75 });
  const buildStorageRack = (rx: number, rz: number) => {
    const g = new Group();
    g.position.set(rx, 0, rz);
    parent.add(g);
    for (const px of [-0.72, 0.72]) for (const pz of [-0.24, 0.24]) box(0.05, 1.9, 0.05, rackMetal, px, 0.95, pz, g);
    for (const sy of [0.35, 0.92, 1.5]) {
      box(1.5, 0.04, 0.52, rackMetal, 0, sy, 0, g);
      box(0.4, 0.34, 0.38, boxBrown1, -0.44, sy + 0.19, 0, g);
      box(0.41, 0.04, 0.08, tapeMat, -0.44, sy + 0.37, 0, g);
      box(0.36, 0.3, 0.36, boxBrown2, 0.04, sy + 0.17, 0, g);
      for (let k = 0; k < 4; k++) {
        box(0.08, 0.32, 0.28, std({ color: ['#3b82f6', '#e9a825', '#10b981', '#ec4899'][k]!, roughness: 0.55 }), 0.36 + k * 0.1, sy + 0.18, 0, g);
      }
    }
  };
  buildStorageRack(-11.0, 1.52);
  buildStorageRack(-9.2, 1.52);
  buildStorageRack(-11.0, 3.88);
  box(0.46, 0.38, 0.42, boxBrown1, -11.5, 0.19, 2.7, parent);
  box(0.35, 0.28, 0.35, boxBrown2, -11.45, 0.52, 2.7, parent).rotation.y = 0.25;

  // ---------- 6. FRONT BAND (Z: +6.0 .. +12.2) — COMPLETELY BELOW SOUTH CORRIDOR! ----------
  const frontZ0 = 6.0;
  solidWallX(-6.2, frontZ0, 12.2, 2.05, wallInnerMat);
  solidWallX(3.2, frontZ0, 9.2, 1.85, wallInnerMat);

  // 6A. AREA PRINT & FOTOKOPI (X: -11.6 .. -6.2, Z: 6.0 .. 9.4) — Semua perabot mepet rapi ke dinding!
  solidWallZ(frontZ0, -11.6, -9.3, 1.9, wallInnerMat);
  openDoorZ(-8.4, frontZ0, 1.6, 1.85, 1);
  solidWallZ(frontZ0, -7.5, -6.2, 1.9, wallInnerMat);
  mountSign('Print & Fotokopi', '#38bdf8', -10.45, 1.52, frontZ0 + 0.14, 1.85);
  // Mesin Fotokopi besar mepet sudut kiri-belakang (dinding barat x = -11.6 & selatan z = 9.4)
  const copyG = new Group();
  copyG.position.set(-10.85, 0, 8.65);
  parent.add(copyG);
  box(0.92, 0.98, 0.72, whiteDeviceMat, 0, 0.49, 0, copyG);
  box(0.78, 0.14, 0.62, cabinetMat, 0, 0.76, -0.04, copyG);
  box(0.84, 0.08, 0.66, whiteDeviceMat, 0, 1.02, 0, copyG);
  box(0.18, 0.06, 0.03, std({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.0 }), 0.22, 0.92, -0.37, copyG, false, false);
  // Rak stok kertas A4 & toner mepet dinding barat-utara
  box(0.54, 1.35, 1.1, cabinetMat, -11.12, 0.675, 7.1, parent);
  for (const sy of [0.35, 0.78, 1.18]) {
    box(0.46, 0.03, 1.02, chromeTrimMat, -11.12, sy, 7.1, parent, false, true);
    box(0.32, 0.16, 0.28, porcelainMat, -11.08, sy + 0.1, 6.82, parent);
    box(0.32, 0.16, 0.28, porcelainMat, -11.08, sy + 0.1, 7.36, parent);
  }
  // Meja Printer, Scanner & Pemotong Kertas mepet rapi ke dinding selatan (z = 8.85, belakang di 9.24!)
  box(2.4, 0.78, 0.74, cabinetMat, -7.8, 0.39, 8.85, parent);
  box(2.44, 0.05, 0.78, std({ color: '#b7c1d0', roughness: 0.55 }), -7.8, 0.8, 8.85, parent);
  box(0.5, 0.14, 0.38, whiteDeviceMat, -8.52, 0.89, 8.84, parent);
  box(0.44, 0.04, 0.38, std({ color: '#334155', roughness: 0.5 }), -7.78, 0.85, 8.84, parent);
  box(0.03, 0.03, 0.46, std({ color: '#f43f5e', roughness: 0.4 }), -7.56, 0.88, 8.84, parent);
  box(0.3, 0.18, 0.36, porcelainMat, -7.02, 0.91, 8.84, parent);
  // Paper shredder bin mepet dinding timur-utara
  box(0.44, 0.62, 0.38, cabinetMat, -6.68, 0.31, 6.68, parent);
  box(0.32, 0.03, 0.08, std({ color: '#0f172a', roughness: 0.3 }), -6.68, 0.63, 6.68, parent);

  // 6B. ★ RUANG MEETING — LUXURY EXECUTIVE BOARDROOM (X: -6.2 .. +3.2, Z: 6.0 .. 12.2, 9.4m × 6.2m!) ★
  solidWallZ(frontZ0, -6.2, -5.65, 2.05, wallInnerMat);
  openDoorZ(-4.9, frontZ0, 1.5, 2.0, 1);
  solidWallZ(frontZ0, -4.15, 3.2, 2.15, wallInnerMat);
  mountSign('Ruang Meeting', '#f5b027', -2.2, 1.84, frontZ0 + 0.15, 2.1);
  // Luxury navy-charcoal boardroom carpet with crisp brushed-gold perimeter border
  box(8.05, 0.016, 4.65, goldTrimMat, -1.25, 0.022, 9.55, parent, false, true);
  box(7.82, 0.02, 4.42, std({ color: '#1a2234', roughness: 0.88 }), -1.25, 0.025, 9.55, parent, false, true);

  // Fluted walnut wood-slat accent wall behind West Presentation TV + brushed-gold frame + warm LED strip!
  box(0.05, 1.9, 3.6, goldTrimMat, -6.08, 1.05, 9.55, parent, false, true);
  box(0.06, 1.8, 3.48, woodSlatMat, -6.06, 1.05, 9.55, parent, false, true);
  const tvTex = createPresentationScreenTex(track);
  box(0.08, 1.32, 2.48, cabinetMat, -6.0, 1.22, 9.55, parent);
  const westTv = add(new Mesh(geo(new PlaneGeometry(2.34, 1.18)), track(new MeshBasicMaterial({ map: tvTex }))), -5.95, 1.22, 9.55, parent, false, false);
  westTv.rotation.y = Math.PI / 2;
  // Executive walnut & brass presenter podium right beside Bima's stage
  const boardWalnutMat = std({ color: '#38271e', roughness: 0.56, metalness: 0.08 });
  box(0.44, 0.96, 0.58, boardWalnutMat, -4.85, 0.48, 8.5, parent);
  box(0.48, 0.04, 0.62, goldTrimMat, -4.85, 0.98, 8.5, parent);
  box(0.03, 0.58, 0.32, goldTrimMat, -4.62, 0.52, 8.5, parent);

  // North Feature Wall: wood-slat backdrop + Strategy TV + Interactive Mission Board + Framed Gold Art
  box(6.6, 1.78, 0.04, woodSlatMat, -0.5, 1.08, frontZ0 + 0.12, parent, false, true);
  box(6.6, 0.03, 0.05, goldTrimMat, -0.5, 1.97, frontZ0 + 0.13, parent, false, false);
  box(2.05, 1.04, 0.06, cabinetMat, -2.2, 1.06, frontZ0 + 0.16, parent);
  add(new Mesh(geo(new PlaneGeometry(1.92, 0.94)), track(new MeshBasicMaterial({ map: tvTex }))), -2.2, 1.06, frontZ0 + 0.195, parent, false, false);
  const boardX = 0.75;
  const boardY = 1.06;
  const boardZ = frontZ0 + 0.16;
  box(1.85, 1.02, 0.06, cabinetMat, boardX, boardY, boardZ, parent);
  box(1.72, 0.9, 0.02, std({ color: '#131826', roughness: 0.38 }), boardX, boardY, boardZ + 0.035, parent, false, true);
  const noteColors = ['#ffd166', '#f43f5e', '#38bdf8', '#34d399', '#f472b6', '#a78bfa', '#fbbf24', '#60a5fa'];
  const notes = noteColors.map((c, i) => {
    const nMat = std({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.4 });
    const n = box(0.3, 0.23, 0.02, nMat, boardX - 0.56 + (i % 4) * 0.37, boardY + 0.17 - Math.floor(i / 4) * 0.35, boardZ + 0.055, parent, false, false);
    n.rotation.z = ((i * 37) % 7) / 80 - 0.04;
    return n;
  });

  // Luxury Walnut & Brass Conference Table (5.0m × 1.6m) + Center Marble Inlay + Table Plant & Water Carafe
  box(5.06, 0.03, 1.66, goldTrimMat, -1.1, 0.71, 9.55, parent);
  box(5.0, 0.075, 1.6, boardWalnutMat, -1.1, 0.745, 9.55, parent);
  box(3.7, 0.02, 0.34, std({ color: '#202636', roughness: 0.35, metalness: 0.25 }), -1.1, 0.79, 9.55, parent);
  box(3.74, 0.015, 0.38, goldTrimMat, -1.1, 0.785, 9.55, parent);
  box(0.18, 0.7, 1.02, boardWalnutMat, -2.95, 0.35, 9.55, parent);
  box(0.2, 0.04, 1.06, goldTrimMat, -2.95, 0.04, 9.55, parent);
  box(0.18, 0.7, 1.02, boardWalnutMat, 0.75, 0.35, 9.55, parent);
  box(0.2, 0.04, 1.06, goldTrimMat, 0.75, 0.04, 9.55, parent);
  // Table centerpieces: bonsai planter + water carafe & glasses
  plant(-1.1, 0.8, 9.55, 0.36);
  add(new Mesh(geo(new CylinderGeometry(0.05, 0.065, 0.2, 12)), std({ color: '#bae6fd', roughness: 0.15, transparent: true, opacity: 0.78 })), -2.15, 0.9, 9.55, parent);
  add(new Mesh(geo(new CylinderGeometry(0.05, 0.065, 0.2, 12)), std({ color: '#bae6fd', roughness: 0.15, transparent: true, opacity: 0.78 })), -0.05, 0.9, 9.55, parent);

  // 9 Executive Leather Conference Chairs (dark leather + gold accent legs!)
  const mChairMat = std({ color: '#1b202e', roughness: 0.52, metalness: 0.16 });
  for (const cx of [-3.05, -1.75, -0.45, 0.85]) {
    box(0.48, 0.07, 0.48, mChairMat, cx, 0.46, 8.32, parent);
    box(0.46, 0.54, 0.07, mChairMat, cx, 0.75, 8.08, parent);
    box(0.05, 0.42, 0.05, goldTrimMat, cx, 0.22, 8.32, parent);
    box(0.48, 0.07, 0.48, mChairMat, cx, 0.46, 10.78, parent);
    box(0.46, 0.54, 0.07, mChairMat, cx, 0.75, 11.02, parent);
    box(0.05, 0.42, 0.05, goldTrimMat, cx, 0.22, 10.78, parent);
  }
  // 9th Chair at East Head of Table
  box(0.48, 0.07, 0.48, mChairMat, 1.84, 0.46, 9.55, parent);
  box(0.07, 0.54, 0.46, mChairMat, 2.08, 0.75, 9.55, parent);
  box(0.05, 0.42, 0.05, goldTrimMat, 1.84, 0.22, 9.55, parent);
  // Sleek Mini Laptops along both sides of conference table
  for (const [lx, lz, flip] of [
    [-3.05, 9.06, 1],
    [-1.75, 10.04, -1],
    [-0.45, 9.06, 1],
    [0.85, 10.04, -1],
  ] as const) {
    box(0.32, 0.02, 0.22, cabinetMat, lx, 0.795, lz, parent);
    box(0.32, 0.2, 0.018, std({ color: '#1e293b', emissive: '#38bdf8', emissiveIntensity: 0.25 }), lx, 0.895, lz + 0.1 * flip, parent).rotation.x = 0.25 * flip;
  }
  // Luxury East-Wall Refreshment Credenza (coffee carafe + cups + warm standing lamp)
  box(0.48, 0.76, 1.9, boardWalnutMat, 2.8, 0.38, 8.45, parent);
  box(0.52, 0.04, 1.94, goldTrimMat, 2.8, 0.78, 8.45, parent);
  add(new Mesh(geo(new CylinderGeometry(0.08, 0.09, 0.26, 12)), chromeTrimMat), 2.78, 0.93, 8.05, parent);
  add(new Mesh(geo(new CylinderGeometry(0.045, 0.04, 0.08, 10)), whiteDeviceMat), 2.78, 0.84, 8.5, parent);
  add(new Mesh(geo(new CylinderGeometry(0.045, 0.04, 0.08, 10)), whiteDeviceMat), 2.78, 0.84, 8.75, parent);
  // Tall brass floor lamp in South-East corner + warm boardroom ceiling light
  add(new Mesh(geo(new CylinderGeometry(0.14, 0.16, 0.04, 12)), goldTrimMat), 2.65, 0.02, 11.45, parent);
  add(new Mesh(geo(new CylinderGeometry(0.025, 0.028, 1.65, 10)), goldTrimMat), 2.65, 0.84, 11.45, parent);
  add(new Mesh(geo(new CylinderGeometry(0.15, 0.22, 0.26, 14)), std({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0.85, roughness: 0.4 })), 2.65, 1.72, 11.45, parent, false, false);
  if (enableLights) {
    const boardLight = new PointLight('#ffe6be', 1.1, 11.0, 1.6);
    boardLight.position.set(-1.1, 3.2, 9.55);
    parent.add(boardLight);
  }
  plant(2.55, 0, 6.75, 0.92);
  plant(-5.5, 0, 11.55, 0.92);

  // 6C. TERAS LOUNGE SANTAI (X: +3.2 .. +11.6, Z: 6.0 .. 9.2) — Wood-slat accent wall + plush lounge
  solidWallZ(frontZ0, 8.8, 11.6, 1.85, woodSlatMat);
  mountSign('Teras Lounge', '#34d399', 10.2, 1.5, frontZ0 + 0.14, 1.75);
  box(6.6, 0.018, 2.2, std({ color: '#232a39', roughness: 0.88 }), 7.4, 0.025, 7.65, parent, false, true);
  box(2.5, 0.36, 0.78, sofaMat, 7.4, 0.2, 8.35, parent);
  box(2.5, 0.48, 0.18, sofaDarkMat, 7.4, 0.6, 8.66, parent);
  box(0.16, 0.48, 0.78, sofaDarkMat, 6.21, 0.34, 8.35, parent);
  box(0.16, 0.48, 0.78, sofaDarkMat, 8.59, 0.34, 8.35, parent);
  add(new Mesh(geo(new CylinderGeometry(0.48, 0.48, 0.05, 18)), cabinetMat), 7.4, 0.34, 7.25, parent);
  add(new Mesh(geo(new CylinderGeometry(0.05, 0.06, 0.32, 10)), chromeTrimMat), 7.4, 0.16, 7.25, parent);
  plant(4.2, 0, 8.3, 1.0);
  plant(10.6, 0, 8.3, 1.0);
  plant(10.6, 0, 6.6, 0.82);

  // ---------- 6D. NIGHT SLEEPOVER PROPS (Kasur lantai + bantal + selimut + lampu tidur hangat, muncul saat jam pulang/tidur!) ----------
  const nightSleepGroup = new Group();
  nightSleepGroup.visible = false;
  parent.add(nightSleepGroup);
  const pillowMat = std({ color: '#f1f5f9', roughness: 0.88 });
  const buildFloorMat = (mx: number, mz: number, rotY: number, matCol: string, blanketCol: string) => {
    const g = new Group();
    g.position.set(mx, 0.025, mz);
    g.rotation.y = rotY;
    nightSleepGroup.add(g);
    // Soft floor sleeping mat
    box(0.88, 0.045, 1.62, std({ color: matCol, roughness: 0.9 }), 0, 0.022, 0, g, false, true);
    // Cute plump pillow at +Z end (where chibi head rests when poseGroup.rotation.x = +Math.PI/2)
    const pil = box(0.54, 0.13, 0.34, pillowMat, 0, 0.095, 0.54, g, true, true);
    pil.scale.set(1, 0.85, 1);
    // Cozy pastel blanket draped across the lower half
    box(0.82, 0.06, 0.84, std({ color: blanketCol, roughness: 0.92 }), 0, 0.075, -0.28, g, false, true);
  };
  // 3 Floor Sleeping Mats in open Central Hub carpet lanes (aligned dead-center under sleeping chibis!)
  buildFloorMat(-0.95, -0.05, 0.12, '#2b3650', '#38bdf8');
  buildFloorMat(-0.95, 2.05, -0.15, '#2f324d', '#f472b6');
  buildFloorMat(2.95, 0.45, 0.35, '#28394a', '#34d399');
  // Extra cozy sleeping pillows on North Sofa, South Sofa & Teras Lounge Sofa (inward from armrests!)
  box(0.46, 0.13, 0.34, pillowMat, 1.02, 0.43, -0.86, nightSleepGroup);
  box(0.46, 0.13, 0.34, pillowMat, 0.08, 0.43, 2.86, nightSleepGroup);
  box(0.46, 0.13, 0.34, pillowMat, 7.92, 0.43, 8.28, nightSleepGroup);
  // Warm amber bedside night-lamp orb placed cleanly beside the plant on the Hub coffee table
  const nightLampMat = std({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 1.5, roughness: 0.25 });
  add(new Mesh(geo(new CylinderGeometry(0.08, 0.1, 0.07, 12)), cabinetMat), 0.94, 0.385, 0.88, nightSleepGroup);
  add(new Mesh(geo(new SphereGeometry(0.11, 14, 12)), nightLampMat), 0.94, 0.49, 0.88, nightSleepGroup, false, false);
  if (enableLights) {
    const sleepGlow = new PointLight('#ffb85c', 1.55, 9.5, 1.6);
    sleepGlow.position.set(0.94, 1.25, 0.88);
    nightSleepGroup.add(sleepGlow);
  }

  // ---------- 7. Dynamic Room Lighting & Time-of-Day Update ----------
  const setRoomStates = (activeRooms: Set<RoomKey>, phase: TimePhase) => {
    const isNight = phase === 'malam';
    const isSunset = phase === 'sore';
    const tex = isNight ? cityNightTex : isSunset ? citySunsetTex : cityDayTex;
    windowGlassMat.map = tex;
    windowGlassMat.emissiveMap = tex;
    windowGlassMat.emissive.set(isSunset ? '#ffb982' : isNight ? '#5f8fd8' : '#7ba6db');
    windowGlassMat.emissiveIntensity = isNight ? 0.95 : isSunset ? 0.84 : 0.62;
    windowGlassMat.needsUpdate = true;

    baseFloorMat.color.set(isNight ? '#3d4558' : isSunset ? '#5e5b6e' : '#636d82');
    hubFloorMat.color.set(isNight ? '#444e64' : isSunset ? '#686278' : '#6c778f');

    for (const rv of rooms) {
      const open = activeRooms.has(rv.key);
      rv.lockOverlay.visible = !open;
      rv.rugMesh.visible = open;
      rv.signMat.map = open ? rv.signTexOpen : rv.signTexLocked;
      rv.signMat.needsUpdate = true;

      const baseColor = open
        ? isNight
          ? '#444c5e'
          : isSunset
            ? '#6c6878'
            : phase === 'siang'
              ? '#78839a'
              : '#6c768a'
        : '#282d3a';
      rv.floorMat.color.set(baseColor);
      rv.ledMat.emissive.set(open ? rv.accent : '#141822');
      rv.ledMat.emissiveIntensity = open ? (isNight ? 1.5 : isSunset ? 1.15 : 0.85) : 0;
      if (rv.roomLight) {
        rv.roomLight.intensity = open ? (isNight ? 1.25 : isSunset ? 0.92 : 0.7) : 0.08;
        rv.roomLight.color.set(open ? (isNight ? '#b9d8ff' : isSunset ? '#ffe0bc' : '#eef5ff') : '#3b4560');
      }
    }
    for (const m of ledAccentMats) {
      m.emissiveIntensity = isNight ? 1.75 : isSunset ? 1.35 : 1.05;
    }
  };

  return {
    rooms,
    windowGlassMat,
    cityDayTex,
    citySunsetTex,
    cityNightTex,
    ledAccentMats,
    notes,
    boardPos: { x: boardX, y: boardY + 0.72, z: boardZ + 0.06 },
    setRoomStates,
    setSleepMode: (sleeping: boolean) => {
      nightSleepGroup.visible = sleeping;
      beanMeshes.forEach((bb, i) => {
        if (sleeping) {
          const [nx, nz] = beanNightSpots[i]!;
          bb.position.set(nx, 0.28, nz);
          bb.scale.set(1.12, 0.65, 1.02);
        } else {
          const [dx, dz] = beanDaySpots[i]!;
          bb.position.set(dx, 0.28, dz);
          bb.scale.set(1.15, 0.65, 1.15);
        }
      });
    },
  };
}
