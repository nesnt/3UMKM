/**
 * 1 Base Model Karakter Chibi Modular (Cowok & Cewek) untuk Kantor AI 3D.
 * Semua objek dibuat prosedural dengan Three.js agar tetap ringan namun ekspresif & ikonik.
 * Konvensi arah lokal karakter: -Z = depan (wajah), +Z = belakang, -X = kiri, +X = kanan.
 */
import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import type { AksesoriAgen, GayaRambut, GenderAgen, TampilanAgen } from './config';
import type { Activity } from './office';

export type ChibiAction =
  | 'idle'
  | 'coffee'
  | 'gaming'
  | 'chatting'
  | 'eating'
  | 'printing'
  | 'archiving'
  | 'washing'
  | 'meeting'
  | 'presenting'
  | 'sleepLay'
  | 'sleepCurl'
  | 'sleepSit'
  | 'sleepLeanL'
  | 'sleepLeanR'
  | 'sleepDesk';

export interface ChibiRig {
  root: Group;
  poseGroup: Group;
  body: Group;
  head: Group;
  armL: Group;
  armR: Group;
  legL: Group;
  legR: Group;
  eyeL: Group;
  eyeR: Group;
  eyeClosedL: Mesh;
  eyeClosedR: Mesh;
  browL: Mesh;
  browR: Mesh;
  mouth: Mesh;
  shadow: Mesh;
  statusRing: Mesh;
  coffeeCup: Group;
  gamepad: Group;
  paperStack: Group;
  clipboard: Group;
}

const DEFAULT_SKIN = ['#f1c7a5', '#e8b896', '#d9a07b', '#f0c09c', '#c68863'];
const DEFAULT_HAIR_COLOR = ['#2b1d16', '#3b241d', '#1f1930', '#5a3825', '#4a2535'];
const MALE_HAIR: GayaRambut[] = ['pendek', 'belahTengah', 'ikal', 'klimis'];
const FEMALE_HAIR: GayaRambut[] = ['bob', 'cepol', 'panjang', 'kuncir'];
const DEFAULT_ACC: AksesoriAgen[][] = [['kacamata'], ['headset'], ['lanyard'], ['bando'], ['topi'], ['baret'], ['rompi'], ['apron'], []];

export type PeranKatalog =
  | 'pemimpin'
  | 'kasir'
  | 'akuntan'
  | 'penagih'
  | 'gudang'
  | 'penjadwal'
  | 'copywriter'
  | 'promo'
  | 'balas_chat'
  | 'analis';

/** Preset tampilan chibi modular untuk Pemimpin + 9 peran katalog agen. */
export const KATALOG_TAMPILAN: Record<PeranKatalog, { warna: string; tampilan: TampilanAgen }> = {
  pemimpin: {
    warna: '#10b981',
    tampilan: { gender: 'cowok', rambut: 'klimis', warnaRambut: '#23192d', warnaKulit: '#e8b896', aksesoris: ['jas', 'dasi'] },
  },
  kasir: {
    warna: '#2a9d8f',
    tampilan: { gender: 'cewek', rambut: 'cepol', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['apron', 'visor'] },
  },
  akuntan: {
    warna: '#e9a825',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['kacamata', 'lanyard'] },
  },
  penagih: {
    warna: '#3b5998',
    tampilan: { gender: 'cowok', rambut: 'klimis', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['dasi', 'kacamataKotak'] },
  },
  gudang: {
    warna: '#e4572e',
    tampilan: { gender: 'cowok', rambut: 'pendek', warnaRambut: '#2b1d16', warnaKulit: '#c68863', aksesoris: ['rompi', 'topi'] },
  },
  penjadwal: {
    warna: '#0ea5a4',
    tampilan: { gender: 'cewek', rambut: 'kuncir', warnaRambut: '#4a2535', warnaKulit: '#f1c7a5', aksesoris: ['bando', 'lanyard'] },
  },
  copywriter: {
    warna: '#ec4899',
    tampilan: { gender: 'cewek', rambut: 'panjang', warnaRambut: '#3b241d', warnaKulit: '#f0c09c', aksesoris: ['baret'] },
  },
  promo: {
    warna: '#f43f5e',
    tampilan: { gender: 'cowok', rambut: 'ikal', warnaRambut: '#5a3825', warnaKulit: '#e8b896', aksesoris: ['kacamata', 'dasiKupu'] },
  },
  balas_chat: {
    warna: '#3a86ff',
    tampilan: { gender: 'cewek', rambut: 'bob', warnaRambut: '#2b1d16', warnaKulit: '#f1c7a5', aksesoris: ['headset', 'lanyard'] },
  },
  analis: {
    warna: '#7c3aed',
    tampilan: { gender: 'cowok', rambut: 'belahTengah', warnaRambut: '#1f1930', warnaKulit: '#d9a07b', aksesoris: ['jas', 'kacamataKotak', 'dasiKupu'] },
  },
};

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Menghasilkan konfigurasi tampilan modular yang deterministik bila agen belum punya preset. */
export function resolveTampilan(key: string, index: number, custom?: TampilanAgen): Required<TampilanAgen> {
  const h = hashString(key || String(index));
  const gender: GenderAgen = custom?.gender ?? (index % 2 === 0 ? 'cowok' : 'cewek');
  const poolRambut = gender === 'cowok' ? MALE_HAIR : FEMALE_HAIR;
  const rambut: GayaRambut = custom?.rambut ?? poolRambut[h % poolRambut.length]!;
  const warnaRambut = custom?.warnaRambut ?? DEFAULT_HAIR_COLOR[h % DEFAULT_HAIR_COLOR.length]!;
  const warnaKulit = custom?.warnaKulit ?? DEFAULT_SKIN[(h + index) % DEFAULT_SKIN.length]!;
  const aksesoris = custom?.aksesoris ?? DEFAULT_ACC[h % DEFAULT_ACC.length]!;
  return { gender, rambut, warnaRambut, warnaKulit, aksesoris };
}

function darkenHex(hex: string, factor: number): string {
  const c = new Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function lightenHex(hex: string, amount: number): string {
  const c = new Color(hex);
  c.lerp(new Color('#ffffff'), amount);
  return `#${c.getHexString()}`;
}

export interface BuildChibiOptions {
  key: string;
  index: number;
  shirtColor: string;
  tampilan?: TampilanAgen;
  track: <T extends { dispose(): void }>(x: T) => T;
}

/** Membangun 1 karakter chibi modular lengkap dengan wajah, rambut, outfit cowok/cewek, aksesoris, dan bayangan. */
export function buildChibiCharacter({ key, index, shirtColor, tampilan, track }: BuildChibiOptions): ChibiRig {
  const cfg = resolveTampilan(key, index, tampilan);
  const isFemale = cfg.gender === 'cewek';
  const hasAcc = (a: AksesoriAgen) => cfg.aksesoris.includes(a);

  const geo = <T extends BufferGeometry>(g: T) => track(g);
  const lambert = (
    color: string,
    extra?: { emissive?: string; emissiveIntensity?: number; roughness?: number; metalness?: number },
  ) =>
    track(
      new MeshStandardMaterial({
        color,
        roughness: extra?.roughness ?? 0.62,
        metalness: extra?.metalness ?? 0.04,
        ...(extra?.emissive ? { emissive: extra.emissive, emissiveIntensity: extra.emissiveIntensity ?? 0.4 } : {}),
      }),
    );
  const shiny = (color: string) =>
    track(new MeshStandardMaterial({ color, roughness: 0.14, metalness: 0.12 }));

  const add = (m: Mesh, x: number, y: number, z: number, parent: Group) => {
    m.position.set(x, y, z);
    m.userData.agentKey = key;
    parent.add(m);
    return m;
  };

  // Soft-toy PBR materials (menyatu halus dengan pencahayaan kantor futuristik)
  const skinMat = lambert(cfg.warnaKulit, { roughness: 0.56, metalness: 0.02 });
  const noseMat = lambert(darkenHex(cfg.warnaKulit, 0.92), { roughness: 0.55 });
  const shirtMat = lambert(shirtColor, { roughness: 0.58, metalness: 0.05 });
  const shirtDarkMat = lambert(darkenHex(shirtColor, 0.72), { roughness: 0.62 });
  const collarMat = lambert('#fffdf9', { roughness: 0.55 });
  const hairMat = lambert(cfg.warnaRambut, { roughness: 0.44, metalness: 0.06 });
  const pantsMat = lambert(isFemale ? '#352b4f' : '#2b2540', { roughness: 0.68 });
  const skirtMat = lambert(darkenHex(shirtColor, 0.55), { roughness: 0.62 });
  const shoeMat = lambert(isFemale ? '#4a3556' : '#262133', { roughness: 0.48, metalness: 0.08 });
  const shoeSoleMat = lambert('#f4f1ea', { roughness: 0.65 });
  const eyeMat = shiny('#161024');
  const whiteMat = track(new MeshBasicMaterial({ color: '#ffffff' }));
  const blushMat = lambert('#ff8fab', { roughness: 0.72, emissive: '#ff6b93', emissiveIntensity: 0.12 });
  const mouthMat = lambert('#b85468', { roughness: 0.55 });
  const shadowMat = track(new MeshBasicMaterial({ color: '#090c16', transparent: true, opacity: 0.22, depthWrite: false }));
  const ringMat = track(new MeshBasicMaterial({ color: shirtColor, transparent: true, opacity: 0.55, depthWrite: false }));

  const root = new Group();
  root.userData.agentKey = key;

  // Soft ground shadow attached to character root so it follows while walking
  const shadow = add(new Mesh(geo(new CircleGeometry(0.42, 22)), shadowMat), 0, 0.014, 0, root);
  shadow.rotation.x = -Math.PI / 2;

  // Subtle futuristic glowing status halo under active/working agent
  const statusRing = add(new Mesh(geo(new RingGeometry(0.41, 0.48, 32)), ringMat), 0, 0.018, 0, root);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.visible = false;

  // Inner articulated pose group (so sleeping/lying/leaning never tilts floor shadow or status ring!)
  const poseGroup = new Group();
  poseGroup.userData.agentKey = key;
  root.add(poseGroup);

  // ---------- TORSO / BODY ----------
  const body = new Group();
  body.position.set(0, 0.76, 0);
  poseGroup.add(body);

  const hasSuit = hasAcc('jas');
  const torsoBaseMat = hasSuit ? lambert('#23273a') : shirtMat;

  // Chibi rounded torso
  const torsoMesh = add(
    new Mesh(geo(new CapsuleGeometry(isFemale ? 0.175 : 0.195, isFemale ? 0.19 : 0.21, 6, 14)), torsoBaseMat),
    0,
    0,
    0,
    body,
  );
  torsoMesh.scale.set(isFemale ? 1.0 : 1.06, 1.0, 0.86);

  // Crisp collar
  const collar = add(new Mesh(geo(new CylinderGeometry(0.115, 0.145, 0.06, 14)), collarMat), 0, 0.165, 0, body);
  collar.scale.set(1.0, 1.0, 0.9);

  // Cute neck
  add(new Mesh(geo(new CylinderGeometry(0.072, 0.082, 0.11, 12)), skinMat), 0, 0.23, 0, body);

  // Outfit variations: skirt for female, neat belt for male
  if (isFemale) {
    const skirt = add(new Mesh(geo(new CylinderGeometry(0.165, 0.245, 0.22, 16)), skirtMat), 0, -0.17, 0, body);
    skirt.scale.set(1.02, 1.0, 0.92);
    // Cute waist ribbon
    add(new Mesh(geo(new CylinderGeometry(0.172, 0.172, 0.035, 16)), shirtDarkMat), 0, -0.07, 0, body);
  } else {
    const belt = add(new Mesh(geo(new CylinderGeometry(0.198, 0.198, 0.04, 16)), lambert('#1e192c')), 0, -0.14, 0, body);
    belt.scale.set(1.05, 1.0, 0.86);
    add(new Mesh(geo(new BoxGeometry(0.06, 0.042, 0.02)), lambert('#e6b84c')), 0, -0.14, -0.17, body);
  }

  // Accessory: Blazer / Jas + Tie (Pemimpin)
  if (hasSuit) {
    // Crisp white inner shirt V-panel on front (-Z)
    add(new Mesh(geo(new BoxGeometry(0.11, 0.22, 0.03)), collarMat), 0, 0.04, -0.155, body);
    // Blazer lapels
    const lapelL = add(new Mesh(geo(new BoxGeometry(0.065, 0.22, 0.035)), lambert('#1a1d2d')), -0.075, 0.03, -0.16, body);
    lapelL.rotation.z = -0.18;
    const lapelR = add(new Mesh(geo(new BoxGeometry(0.065, 0.22, 0.035)), lambert('#1a1d2d')), 0.075, 0.03, -0.16, body);
    lapelR.rotation.z = 0.18;
    // Pocket square accent (shirtColor)
    add(new Mesh(geo(new BoxGeometry(0.055, 0.022, 0.02)), shirtMat), 0.11, 0.05, -0.165, body);
  }

  if (hasAcc('dasi')) {
    const tieMat = lambert(hasSuit ? shirtColor : darkenHex(shirtColor, 0.6));
    add(new Mesh(geo(new BoxGeometry(0.045, 0.04, 0.03)), tieMat), 0, 0.13, -0.17, body);
    const tieBody = add(new Mesh(geo(new BoxGeometry(0.04, 0.18, 0.025)), tieMat), 0, 0.02, -0.172, body);
    tieBody.rotation.x = 0.05;
  }

  if (hasAcc('dasiKupu')) {
    const bowMat = lambert(hasSuit ? shirtColor : darkenHex(shirtColor, 0.55));
    add(new Mesh(geo(new SphereGeometry(0.026, 8, 8)), bowMat), 0, 0.135, -0.174, body);
    const wingL = add(new Mesh(geo(new BoxGeometry(0.055, 0.045, 0.02)), bowMat), -0.042, 0.135, -0.172, body);
    wingL.rotation.z = 0.22;
    const wingR = add(new Mesh(geo(new BoxGeometry(0.055, 0.045, 0.02)), bowMat), 0.042, 0.135, -0.172, body);
    wingR.rotation.z = -0.22;
  }

  if (hasAcc('apron')) {
    // Celemek kasir (bib + kantong depan + tali pinggang)
    const apronMat = lambert('#fffaf0');
    const pocketMat = lambert(lightenHex(shirtColor, 0.55));
    add(new Mesh(geo(new BoxGeometry(0.22, 0.30, 0.035)), apronMat), 0, -0.05, -0.165, body);
    add(new Mesh(geo(new BoxGeometry(0.14, 0.08, 0.04)), pocketMat), 0, -0.11, -0.17, body);
    add(new Mesh(geo(new BoxGeometry(0.025, 0.12, 0.03)), apronMat), -0.07, 0.11, -0.155, body);
    add(new Mesh(geo(new BoxGeometry(0.025, 0.12, 0.03)), apronMat), 0.07, 0.11, -0.155, body);
  }

  if (hasAcc('rompi')) {
    // Rompi kerja gudang (safety vest + garis reflektor kuning terang)
    const vestMat = lambert('#ff7b1c');
    const stripeMat = lambert('#ffe652', { emissive: '#665800', emissiveIntensity: 0.25 });
    const vL = add(new Mesh(geo(new BoxGeometry(0.12, 0.26, 0.04)), vestMat), -0.095, -0.01, -0.16, body);
    vL.rotation.y = 0.12;
    const vR = add(new Mesh(geo(new BoxGeometry(0.12, 0.26, 0.04)), vestMat), 0.095, -0.01, -0.16, body);
    vR.rotation.y = -0.12;
    // Strip reflektor horizontal
    add(new Mesh(geo(new BoxGeometry(0.35, 0.032, 0.34)), stripeMat), 0, -0.08, 0, body);
    add(new Mesh(geo(new BoxGeometry(0.35, 0.028, 0.34)), stripeMat), 0, 0.02, 0, body);
  }

  if (hasAcc('lanyard')) {
    const strapMat = lambert(lightenHex(shirtColor, 0.35));
    const sL = add(new Mesh(geo(new BoxGeometry(0.018, 0.18, 0.018)), strapMat), -0.045, 0.07, -0.165, body);
    sL.rotation.z = 0.22;
    const sR = add(new Mesh(geo(new BoxGeometry(0.018, 0.18, 0.018)), strapMat), 0.045, 0.07, -0.165, body);
    sR.rotation.z = -0.22;
    // ID Card badge
    add(new Mesh(geo(new BoxGeometry(0.07, 0.095, 0.016)), collarMat), 0, -0.04, -0.176, body);
    add(new Mesh(geo(new BoxGeometry(0.052, 0.024, 0.018)), shirtMat), 0, -0.015, -0.178, body);
  }

  // ---------- ARMS (sleeve + crisp cuff + cute skin hand) ----------
  const buildArm = (side: -1 | 1) => {
    const g = new Group();
    const shoulderX = side * (isFemale ? 0.215 : 0.24);
    g.position.set(shoulderX, 0.90, 0);
    // Sleeve
    add(new Mesh(geo(new CapsuleGeometry(0.056, 0.17, 5, 10)), torsoBaseMat), 0, -0.11, 0, g);
    // Crisp sleeve cuff
    add(new Mesh(geo(new CylinderGeometry(0.058, 0.058, 0.025, 12)), collarMat), 0, -0.195, 0, g);
    // Cute rounded hand
    add(new Mesh(geo(new SphereGeometry(0.06, 10, 8)), skinMat), 0, -0.238, 0, g);
    poseGroup.add(g);
    return g;
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  // Cute handheld coffee mug in right hand (Pantry / Kantin / Lounge)
  const coffeeCup = new Group();
  coffeeCup.position.set(0, -0.25, -0.055);
  coffeeCup.rotation.x = -0.85;
  add(new Mesh(geo(new CylinderGeometry(0.052, 0.044, 0.1, 12)), collarMat), 0, 0, 0, coffeeCup);
  add(new Mesh(geo(new CircleGeometry(0.045, 12)), lambert('#4a2c1d', { roughness: 0.3 })), 0, 0.051, 0, coffeeCup).rotation.x = -Math.PI / 2;
  add(new Mesh(geo(new TorusGeometry(0.026, 0.008, 6, 12)), collarMat), 0.052, 0, 0, coffeeCup);
  coffeeCup.visible = false;
  armR.add(coffeeCup);

  // Sleek gaming controller / gamepad held in front of chest when playing games at Hub TV!
  const gamepad = new Group();
  gamepad.position.set(0, 0.02, -0.34);
  const padMat = lambert('#1e2436', { roughness: 0.35, metalness: 0.3 });
  add(new Mesh(geo(new BoxGeometry(0.24, 0.045, 0.12)), padMat), 0, 0, 0, gamepad);
  add(new Mesh(geo(new SphereGeometry(0.022, 8, 6)), lambert('#38bdf8', { emissive: '#38bdf8', emissiveIntensity: 0.8 })), -0.065, 0.025, 0, gamepad);
  add(new Mesh(geo(new SphereGeometry(0.02, 8, 6)), lambert('#ec4899', { emissive: '#ec4899', emissiveIntensity: 0.8 })), 0.065, 0.025, -0.015, gamepad);
  add(new Mesh(geo(new SphereGeometry(0.018, 8, 6)), lambert('#34d399', { emissive: '#34d399', emissiveIntensity: 0.8 })), 0.09, 0.025, 0.015, gamepad);
  gamepad.visible = false;
  body.add(gamepad);

  // Crisp stack of printed white A4 papers in left hand (Area Print & Fotokopi)
  const paperStack = new Group();
  paperStack.position.set(0.04, -0.24, -0.06);
  paperStack.rotation.x = -0.95;
  add(new Mesh(geo(new BoxGeometry(0.16, 0.04, 0.2)), collarMat), 0, 0, 0, paperStack);
  add(new Mesh(geo(new BoxGeometry(0.12, 0.042, 0.025)), lambert('#38bdf8', { roughness: 0.5 })), 0, 0.004, -0.04, paperStack);
  paperStack.visible = false;
  armL.add(paperStack);

  // Clipboard in right hand (Ruang Arsip & Gudang / Ruang Meeting)
  const clipboard = new Group();
  clipboard.position.set(-0.02, -0.24, -0.06);
  clipboard.rotation.x = -0.95;
  add(new Mesh(geo(new BoxGeometry(0.15, 0.02, 0.21)), lambert('#9c6f44', { roughness: 0.7 })), 0, 0, 0, clipboard);
  add(new Mesh(geo(new BoxGeometry(0.125, 0.024, 0.165)), collarMat), 0, 0.004, 0.01, clipboard);
  add(new Mesh(geo(new BoxGeometry(0.06, 0.028, 0.025)), lambert('#94a3b8', { roughness: 0.3, metalness: 0.7 })), 0, 0.008, -0.09, clipboard);
  clipboard.visible = false;
  armR.add(clipboard);

  // ---------- LEGS (leg + cute sneaker/shoe) ----------
  const buildLeg = (side: -1 | 1) => {
    const g = new Group();
    g.position.set(side * 0.095, 0.50, 0);
    // Leg
    add(new Mesh(geo(new CapsuleGeometry(0.062, 0.22, 5, 10)), pantsMat), 0, -0.15, 0, g);
    // Cute rounded shoe (toe facing -Z)
    const shoe = add(new Mesh(geo(new CapsuleGeometry(0.056, 0.065, 5, 10)), shoeMat), 0, -0.32, -0.025, g);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.0, 1.0, 0.82);
    // Subtle rounded sole trim
    add(new Mesh(geo(new BoxGeometry(0.092, 0.016, 0.135)), shoeSoleMat), 0, -0.358, -0.025, g);
    poseGroup.add(g);
    return g;
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // ---------- HEAD (big cute chibi head + dynamic face) ----------
  const head = new Group();
  head.position.set(0, 1.25, 0);
  poseGroup.add(head);

  const headSphere = add(new Mesh(geo(new SphereGeometry(0.285, 22, 18)), skinMat), 0, 0, 0, head);
  headSphere.scale.set(1.06, 0.98, 1.0);

  // Cute ears
  add(new Mesh(geo(new SphereGeometry(0.056, 10, 8)), skinMat), -0.295, -0.02, 0.015, head);
  add(new Mesh(geo(new SphereGeometry(0.056, 10, 8)), skinMat), 0.295, -0.02, 0.015, head);

  // Eyes (facing -Z)
  const buildEye = (side: -1 | 1) => {
    const eg = new Group();
    eg.position.set(side * 0.105, -0.015, -0.272);
    const iris = add(new Mesh(geo(new SphereGeometry(0.044, 12, 10)), eyeMat), 0, 0, 0, eg);
    iris.scale.set(0.88, 1.12, 0.42);
    // Specular chibi highlights
    add(new Mesh(geo(new SphereGeometry(0.014, 8, 6)), whiteMat), -0.014, 0.016, -0.016, eg);
    add(new Mesh(geo(new SphereGeometry(0.008, 6, 6)), whiteMat), 0.012, -0.014, -0.016, eg);
    // Cute eyelashes for female characters
    if (isFemale) {
      const lash = add(new Mesh(geo(new BoxGeometry(0.036, 0.012, 0.012)), eyeMat), side * 0.034, 0.032, -0.01, eg);
      lash.rotation.z = side * 0.42;
    }
    head.add(eg);
    return eg;
  };
  const eyeL = buildEye(-1);
  const eyeR = buildEye(1);

  // Crisp cute curved closed eyelids (︶ ︶) shown clearly while sleeping & blinking!
  const buildClosedEye = (side: -1 | 1) => {
    const arc = add(new Mesh(geo(new TorusGeometry(0.036, 0.011, 8, 16, Math.PI)), eyeMat), side * 0.105, -0.008, -0.279, head);
    arc.rotation.z = Math.PI;
    arc.scale.set(1.12, 0.72, 0.6);
    arc.visible = false;
    return arc;
  };
  const eyeClosedL = buildClosedEye(-1);
  const eyeClosedR = buildClosedEye(1);

  // Eyebrows
  const browMat = lambert(darkenHex(cfg.warnaRambut, 0.85));
  const browL = add(new Mesh(geo(new BoxGeometry(0.072, 0.016, 0.016)), browMat), -0.105, 0.068, -0.278, head);
  const browR = add(new Mesh(geo(new BoxGeometry(0.072, 0.016, 0.016)), browMat), 0.105, 0.068, -0.278, head);

  // Rosy chibi blush cheeks
  const blushL = add(new Mesh(geo(new SphereGeometry(0.042, 10, 8)), blushMat), -0.168, -0.062, -0.242, head);
  blushL.scale.set(1.25, 0.62, 0.25);
  const blushR = add(new Mesh(geo(new SphereGeometry(0.042, 10, 8)), blushMat), 0.168, -0.062, -0.242, head);
  blushR.scale.set(1.25, 0.62, 0.25);

  // Tiny cute chibi button nose
  add(new Mesh(geo(new SphereGeometry(0.017, 8, 6)), noseMat), 0, -0.055, -0.285, head);

  // Cute smile mouth
  const mouth = add(new Mesh(geo(new CapsuleGeometry(0.012, 0.032, 4, 8)), mouthMat), 0, -0.105, -0.274, head);
  mouth.rotation.z = Math.PI / 2;

  // ---------- MODULAR HAIR STYLES ----------
  const hairCap = add(
    new Mesh(geo(new SphereGeometry(0.305, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat),
    0,
    0.025,
    0.02,
    head,
  );
  hairCap.scale.set(1.06, 1.0, 1.02);
  hairCap.rotation.x = 0.22;

  // Back hair base coverage
  const hairBack = add(new Mesh(geo(new SphereGeometry(0.285, 18, 14)), hairMat), 0, -0.01, 0.075, head);
  hairBack.scale.set(1.03, 0.96, 0.85);

  switch (cfg.rambut) {
    case 'klimis': {
      // Neat swept-back executive quiff + sideburns
      const quiff = add(new Mesh(geo(new CapsuleGeometry(0.085, 0.18, 6, 10)), hairMat), -0.03, 0.22, -0.12, head);
      quiff.rotation.set(0.35, 0.2, Math.PI / 2 - 0.18);
      add(new Mesh(geo(new BoxGeometry(0.045, 0.14, 0.08)), hairMat), -0.28, -0.02, -0.04, head);
      add(new Mesh(geo(new BoxGeometry(0.045, 0.14, 0.08)), hairMat), 0.28, -0.02, -0.04, head);
      break;
    }
    case 'pendek': {
      // Cute playful spiky front bangs
      for (const [bx, by, rz] of [
        [-0.14, 0.17, 0.35],
        [-0.04, 0.19, 0.12],
        [0.06, 0.19, -0.14],
        [0.15, 0.16, -0.38],
      ] as const) {
        const bang = add(new Mesh(geo(new CapsuleGeometry(0.045, 0.08, 4, 8)), hairMat), bx, by, -0.23, head);
        bang.rotation.set(0.25, 0, rz);
      }
      break;
    }
    case 'belahTengah': {
      // Soft middle-part curtain bangs
      const bL = add(new Mesh(geo(new CapsuleGeometry(0.068, 0.14, 5, 10)), hairMat), -0.12, 0.14, -0.22, head);
      bL.rotation.set(0.22, 0.25, 0.45);
      const bR = add(new Mesh(geo(new CapsuleGeometry(0.068, 0.14, 5, 10)), hairMat), 0.12, 0.14, -0.22, head);
      bR.rotation.set(0.22, -0.25, -0.45);
      break;
    }
    case 'ikal': {
      // Fluffy curly hair puffs
      for (const [cx, cy, cz, cr] of [
        [-0.14, 0.25, -0.12, 0.105],
        [0, 0.29, -0.08, 0.115],
        [0.14, 0.25, -0.12, 0.105],
        [-0.22, 0.16, -0.02, 0.095],
        [0.22, 0.16, -0.02, 0.095],
        [0, 0.26, 0.12, 0.11],
      ] as const) {
        add(new Mesh(geo(new SphereGeometry(cr, 12, 10)), hairMat), cx, cy, cz, head);
      }
      break;
    }
    case 'bob': {
      // Cute chin-length bob with smooth rounded bangs & cheek-framing locks
      const bang = add(new Mesh(geo(new CapsuleGeometry(0.068, 0.23, 6, 12)), hairMat), 0, 0.175, -0.225, head);
      bang.rotation.z = Math.PI / 2;
      const lockL = add(new Mesh(geo(new CapsuleGeometry(0.075, 0.24, 6, 10)), hairMat), -0.265, -0.06, -0.06, head);
      lockL.rotation.z = -0.08;
      const lockR = add(new Mesh(geo(new CapsuleGeometry(0.075, 0.24, 6, 10)), hairMat), 0.265, -0.06, -0.06, head);
      lockR.rotation.z = 0.08;
      // Plush bob back
      const bobBack = add(new Mesh(geo(new CapsuleGeometry(0.25, 0.12, 6, 14)), hairMat), 0, -0.12, 0.08, head);
      bobBack.scale.set(1.12, 1.0, 0.72);
      break;
    }
    case 'cepol': {
      // Cute high bun + neat flush side-swept bangs
      const bL = add(new Mesh(geo(new CapsuleGeometry(0.055, 0.14, 5, 10)), hairMat), -0.09, 0.165, -0.21, head);
      bL.rotation.set(0.22, 0.2, 0.55);
      const bR = add(new Mesh(geo(new CapsuleGeometry(0.055, 0.11, 5, 10)), hairMat), 0.10, 0.165, -0.205, head);
      bR.rotation.set(0.22, -0.2, -0.5);
      // High bun (cepol) + hair tie
      add(new Mesh(geo(new SphereGeometry(0.125, 14, 12)), hairMat), 0, 0.34, 0.10, head);
      const tie = add(new Mesh(geo(new TorusGeometry(0.095, 0.022, 8, 16)), shirtMat), 0, 0.27, 0.085, head);
      tie.rotation.x = Math.PI / 2 - 0.25;
      break;
    }
    case 'panjang': {
      // Long flowing hair down the back + soft bangs + side locks
      const bang = add(new Mesh(geo(new CapsuleGeometry(0.065, 0.24, 5, 10)), hairMat), 0, 0.18, -0.23, head);
      bang.rotation.z = Math.PI / 2;
      add(new Mesh(geo(new CapsuleGeometry(0.065, 0.28, 5, 10)), hairMat), -0.26, -0.11, -0.05, head);
      add(new Mesh(geo(new CapsuleGeometry(0.065, 0.28, 5, 10)), hairMat), 0.26, -0.11, -0.05, head);
      // Long back drape
      const drape = add(new Mesh(geo(new CapsuleGeometry(0.24, 0.34, 6, 14)), hairMat), 0, -0.22, 0.14, head);
      drape.scale.set(1.15, 1.0, 0.58);
      break;
    }
    case 'kuncir': {
      // Cute twin/high side ponytails + front bangs
      const bang = add(new Mesh(geo(new CapsuleGeometry(0.06, 0.22, 5, 10)), hairMat), 0, 0.18, -0.23, head);
      bang.rotation.z = Math.PI / 2;
      for (const side of [-1, 1] as const) {
        const tail = add(new Mesh(geo(new CapsuleGeometry(0.075, 0.22, 6, 10)), hairMat), side * 0.31, -0.02, 0.11, head);
        tail.rotation.z = side * 0.32;
        add(new Mesh(geo(new SphereGeometry(0.042, 8, 8)), shirtMat), side * 0.26, 0.11, 0.09, head);
      }
      break;
    }
  }

  // ---------- HEAD ACCESSORIES ----------
  if (hasAcc('kacamata') || hasAcc('kacamataKotak')) {
    const isSquare = hasAcc('kacamataKotak');
    const frameMat = lambert('#262036');
    const lensMat = track(new MeshBasicMaterial({ color: '#d8f1ff', transparent: true, opacity: 0.28 }));
    for (const side of [-1, 1] as const) {
      if (isSquare) {
        // Kacamata kotak (untuk Penagih / Analis)
        add(new Mesh(geo(new BoxGeometry(0.125, 0.015, 0.015)), frameMat), side * 0.105, 0.035, -0.298, head);
        add(new Mesh(geo(new BoxGeometry(0.125, 0.015, 0.015)), frameMat), side * 0.105, -0.055, -0.298, head);
        add(new Mesh(geo(new BoxGeometry(0.015, 0.095, 0.015)), frameMat), side * 0.105 - 0.056, -0.01, -0.298, head);
        add(new Mesh(geo(new BoxGeometry(0.015, 0.095, 0.015)), frameMat), side * 0.105 + 0.056, -0.01, -0.298, head);
        add(new Mesh(geo(new BoxGeometry(0.105, 0.08, 0.008)), lensMat), side * 0.105, -0.01, -0.296, head);
      } else {
        add(new Mesh(geo(new TorusGeometry(0.062, 0.011, 8, 18)), frameMat), side * 0.105, -0.012, -0.298, head);
        add(new Mesh(geo(new CircleGeometry(0.056, 16)), lensMat), side * 0.105, -0.012, -0.296, head);
      }
      // Temple arm back to ear
      add(new Mesh(geo(new BoxGeometry(0.014, 0.014, 0.28)), frameMat), side * 0.175, -0.006, -0.15, head);
    }
    // Bridge
    add(new Mesh(geo(new BoxGeometry(0.08, 0.014, 0.014)), frameMat), 0, -0.004, -0.30, head);
  }

  if (hasAcc('headset')) {
    const hsMat = lambert('#2a243d');
    const padMat = lambert(lightenHex(shirtColor, 0.2));
    // Arch over head
    const arch = add(new Mesh(geo(new TorusGeometry(0.325, 0.022, 8, 22, Math.PI)), hsMat), 0, 0.03, 0.01, head);
    arch.rotation.y = 0;
    // Earcups
    for (const side of [-1, 1] as const) {
      const cup = add(new Mesh(geo(new CylinderGeometry(0.075, 0.075, 0.055, 14)), hsMat), side * 0.325, -0.015, 0.015, head);
      cup.rotation.z = Math.PI / 2;
      const accent = add(new Mesh(geo(new CylinderGeometry(0.048, 0.048, 0.06, 12)), padMat), side * 0.33, -0.015, 0.015, head);
      accent.rotation.z = Math.PI / 2;
    }
    // Mic boom on left side curving to mouth
    const mic = add(new Mesh(geo(new BoxGeometry(0.016, 0.016, 0.24)), hsMat), -0.29, -0.085, -0.11, head);
    mic.rotation.y = -0.35;
    add(new Mesh(geo(new SphereGeometry(0.024, 8, 8)), hsMat), -0.23, -0.09, -0.23, head);
  }

  if (hasAcc('topi')) {
    const capMat = lambert(darkenHex(shirtColor, 0.78));
    const capDome = add(
      new Mesh(geo(new SphereGeometry(0.315, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45)), capMat),
      0,
      0.085,
      0.0,
      head,
    );
    capDome.scale.set(1.04, 0.92, 1.04);
    capDome.rotation.x = -0.12;
    // Front visor brim pointing -Z
    const brim = add(new Mesh(geo(new CylinderGeometry(0.24, 0.26, 0.025, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7)), capMat), 0, 0.16, -0.16, head);
    brim.rotation.x = 0.14;
    // Cute top button
    add(new Mesh(geo(new SphereGeometry(0.032, 8, 8)), collarMat), 0, 0.365, -0.02, head);
  }

  if (hasAcc('visor')) {
    // Topi visor kasir (terbuka di atas, pinggiran depan -Z)
    const visorMat = lambert(darkenHex(shirtColor, 0.8));
    const band = add(new Mesh(geo(new TorusGeometry(0.295, 0.026, 8, 22)), visorMat), 0, 0.155, 0, head);
    band.rotation.x = Math.PI / 2 - 0.1;
    const brim = add(new Mesh(geo(new CylinderGeometry(0.23, 0.25, 0.024, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7)), visorMat), 0, 0.145, -0.17, head);
    brim.rotation.x = 0.15;
  }

  if (hasAcc('baret')) {
    // Topi baret seniman/copywriter miring lucu di atas kepala
    const beretMat = lambert(darkenHex(shirtColor, 0.75));
    const beret = add(new Mesh(geo(new SphereGeometry(0.28, 18, 12)), beretMat), 0.05, 0.275, 0.02, head);
    beret.scale.set(1.12, 0.42, 1.08);
    beret.rotation.set(-0.1, 0, -0.22);
    // Tangkai kecil di puncak baret
    const stem = add(new Mesh(geo(new CylinderGeometry(0.015, 0.018, 0.06, 8)), beretMat), 0.08, 0.39, 0.02, head);
    stem.rotation.z = -0.25;
  }

  if (hasAcc('bando')) {
    const bandMat = lambert(lightenHex(shirtColor, 0.25));
    const band = add(new Mesh(geo(new TorusGeometry(0.312, 0.024, 8, 22, Math.PI)), bandMat), 0, 0.05, -0.04, head);
    band.rotation.x = -0.25;
    // Cute small bow on the side
    const bowL = add(new Mesh(geo(new SphereGeometry(0.055, 10, 8)), shirtMat), 0.19, 0.29, -0.10, head);
    bowL.scale.set(1.2, 0.7, 0.6);
    const bowR = add(new Mesh(geo(new SphereGeometry(0.055, 10, 8)), shirtMat), 0.25, 0.24, -0.10, head);
    bowR.scale.set(1.2, 0.7, 0.6);
  }

  return { root, poseGroup, body, head, armL, armR, legL, legR, eyeL, eyeR, eyeClosedL, eyeClosedR, browL, browR, mouth, shadow, statusRing, coffeeCup, gamepad, paperStack, clipboard };
}

/** Update pose, ekspresi wajah, kedipan mata, properti tangan (kopi/gamepad/kertas/clipboard), dan animasi karakter tiap frame. */
export function animateChibi(
  rig: ChibiRig,
  t: number,
  phase: number,
  opts: {
    sitting: boolean;
    walking: boolean;
    activity: Activity;
    reduce: boolean;
    holdingCoffee?: boolean;
    action?: ChibiAction;
    isLive?: boolean;
  },
) {
  const { sitting, walking, activity, reduce, holdingCoffee = false, action = 'idle', isLive = false } = opts;
  const busy = activity === 'kerja' || activity === 'laporan';

  // Toggle contextual handheld props!
  const act = walking ? 'idle' : action;
  const isSleeping =
    act === 'sleepLay' ||
    act === 'sleepCurl' ||
    act === 'sleepSit' ||
    act === 'sleepLeanL' ||
    act === 'sleepLeanR' ||
    act === 'sleepDesk';
  rig.coffeeCup.visible = !walking && !isSleeping && (holdingCoffee || act === 'coffee' || act === 'eating');
  rig.gamepad.visible = act === 'gaming';
  rig.paperStack.visible = act === 'printing';
  rig.clipboard.visible = act === 'archiving' || act === 'meeting' || act === 'presenting';

  // Glowing floor status halo when actively working or receiving a live mission
  const showHalo = !isSleeping && (isLive || busy);
  rig.statusRing.visible = showHalo;
  if (showHalo) {
    const rm = rig.statusRing.material as MeshBasicMaterial;
    const pulse = reduce ? 1 : 0.5 + 0.5 * Math.sin(t * (isLive ? 6.5 : 3.2) + phase);
    rm.opacity = isLive ? 0.52 + 0.35 * pulse : 0.22 + 0.18 * pulse;
    rig.statusRing.scale.setScalar(isLive ? 1.0 + 0.09 * pulse : 1.0 + 0.04 * pulse);
  }

  // ---------- SLEEPING POSES (after-hours / night sleepover at Central Hub!) ----------
  if (isSleeping) {
    const breathe = reduce ? 0 : Math.sin(t * 1.45 + phase);
    // Unmistakable cute closed sleeping eyes (︶ ︶) — hide open eyes completely!
    rig.eyeL.visible = false;
    rig.eyeR.visible = false;
    rig.eyeClosedL.visible = true;
    rig.eyeClosedR.visible = true;
    rig.browL.rotation.z = 0.16;
    rig.browR.rotation.z = -0.16;
    rig.mouth.scale.set(0.58 + 0.12 * Math.max(0, breathe), 0.72 + 0.25 * Math.max(0, breathe), 1);

    if (act === 'sleepLay') {
      // Lying flat on back on sofa or floor mat: legs angled slightly down (-X) so heels rest FLUSH on mat/cushion!
      rig.poseGroup.position.set(0, 0.22 + 0.01 * breathe, -0.74);
      rig.poseGroup.rotation.set(Math.PI / 2, 0, 0);
      rig.body.position.y = 0.76;
      rig.head.position.y = 1.25;
      rig.armL.position.y = rig.armR.position.y = 0.90;
      rig.legL.position.y = rig.legR.position.y = 0.50;
      rig.armL.rotation.set(0.45 + 0.04 * breathe, 0, 0.32);
      rig.armR.rotation.set(-0.08, 0, -0.38);
      rig.legL.rotation.set(-0.2, 0, 0.07);
      rig.legR.rotation.set(-0.24, 0, -0.09);
      rig.head.rotation.set(0.06, 0.1 * Math.sin(t * 0.4 + phase), 0.1);
      rig.shadow.scale.set(1.0, 1.75, 1);
    } else if (act === 'sleepCurl') {
      // Relaxed side-turn on floor mat: legs resting solidly down on mat (no floating legs!)
      rig.poseGroup.position.set(0, 0.22 + 0.01 * breathe, -0.74);
      rig.poseGroup.rotation.set(Math.PI / 2, 0.32, 0);
      rig.body.position.y = 0.76;
      rig.head.position.y = 1.25;
      rig.armL.position.y = rig.armR.position.y = 0.90;
      rig.legL.position.y = rig.legR.position.y = 0.50;
      rig.armL.rotation.set(0.65 + 0.04 * breathe, 0, 0.28);
      rig.armR.rotation.set(0.42 + 0.04 * breathe, 0, -0.22);
      rig.legL.rotation.set(-0.16, 0, 0.14);
      rig.legR.rotation.set(-0.24, 0, -0.05);
      rig.head.rotation.set(0.02, -0.14, -0.12);
      rig.shadow.scale.set(1.05, 1.55, 1);
    } else if (act === 'sleepDesk') {
      // Hips stay dead-center on Kantin stool (compensated +Z), upper body leans onto table with arms folded as pillow!
      rig.poseGroup.position.set(0, 0.03, 0.27);
      rig.poseGroup.rotation.set(-0.56 + 0.02 * breathe, 0, 0);
      rig.legL.position.y = rig.legR.position.y = 0.54;
      rig.legL.rotation.set(1.32, 0, 0.06);
      rig.legR.rotation.set(1.32, 0, -0.06);
      rig.body.position.y = 0.76 + 0.008 * breathe;
      rig.head.position.y = 1.24 + 0.008 * breathe;
      rig.armL.position.y = rig.armR.position.y = 0.90;
      rig.armL.rotation.set(1.28, 0, 0.44);
      rig.armR.rotation.set(1.28, 0, -0.44);
      rig.head.rotation.set(-0.24, 0.28, 0.34);
      rig.shadow.scale.setScalar(1.05);
    } else if (act === 'sleepLeanL' || act === 'sleepLeanR') {
      // Gently resting head near center buddy's shoulder — zero squishing!
      const dir = act === 'sleepLeanL' ? 1 : -1;
      rig.poseGroup.position.set(0, 0, 0);
      rig.poseGroup.rotation.set(0.12, 0, 0.16 * dir);
      rig.legL.position.y = rig.legR.position.y = 0.54;
      rig.legL.rotation.set(1.22, 0, 0.08);
      rig.legR.rotation.set(1.22, 0, -0.08);
      rig.body.position.y = 0.75 + 0.012 * breathe;
      rig.head.position.y = 1.24 + 0.012 * breathe;
      rig.armL.position.y = rig.armR.position.y = 0.89 + 0.01 * breathe;
      rig.armL.rotation.set(0.45, 0, 0.18);
      rig.armR.rotation.set(0.45, 0, -0.18);
      rig.head.rotation.set(-0.12 + 0.04 * breathe, -0.1 * dir, 0.22 * dir);
      rig.shadow.scale.setScalar(1.05);
    } else {
      // sleepSit (center buddy): sitting slightly proud & comfy so his sleeping face stays 100% visible!
      rig.poseGroup.position.set(0, 0, 0);
      rig.poseGroup.rotation.set(0.08, 0, 0);
      rig.legL.position.y = rig.legR.position.y = 0.54;
      rig.legL.rotation.set(1.22, 0, 0.08);
      rig.legR.rotation.set(1.22, 0, -0.08);
      rig.body.position.y = 0.75 + 0.012 * breathe;
      rig.head.position.y = 1.24 + 0.012 * breathe;
      rig.armL.position.y = rig.armR.position.y = 0.89 + 0.01 * breathe;
      rig.armL.rotation.set(0.48, 0, 0.24);
      rig.armR.rotation.set(0.48, 0, -0.24);
      rig.head.rotation.set(-0.1 + 0.04 * breathe, 0.05, 0.12);
      rig.shadow.scale.setScalar(1.05);
    }
    return;
  }

  // Reset poseGroup & show open eyes (swap to closed eyelid arc during natural blink!)
  rig.poseGroup.position.set(0, 0, 0);
  rig.poseGroup.rotation.set(0, 0, 0);

  // Periodic natural blink (staggered by phase)
  const blinkCycle = (t + phase * 1.37) % 4.4;
  const blinking = !reduce && blinkCycle > 4.24 && blinkCycle < 4.37;
  rig.eyeL.visible = !blinking;
  rig.eyeR.visible = !blinking;
  rig.eyeClosedL.visible = blinking;
  rig.eyeClosedR.visible = blinking;
  rig.eyeL.scale.y = 1;
  rig.eyeR.scale.y = 1;

  // Dynamic expression (eyebrows + mouth)
  if (busy) {
    rig.browL.rotation.z = -0.18;
    rig.browR.rotation.z = 0.18;
    rig.mouth.scale.set(0.75, 0.75, 1);
  } else if (activity === 'belajar') {
    rig.browL.rotation.z = 0.1;
    rig.browR.rotation.z = -0.1;
    rig.mouth.scale.set(0.65, 1.0, 1);
  } else {
    // Siaga / happy chibi smile
    rig.browL.rotation.z = 0.14;
    rig.browR.rotation.z = -0.14;
    rig.mouth.scale.set(1.2, 1.0, 1);
  }

  if (reduce) {
    if (sitting) {
      rig.legL.position.y = rig.legR.position.y = 0.54;
      rig.legL.rotation.set(1.32, 0, 0.04);
      rig.legR.rotation.set(1.32, 0, -0.04);
      rig.body.position.y = 0.76;
      rig.head.position.y = 1.25;
      rig.armL.position.y = rig.armR.position.y = 0.90;
      rig.armL.rotation.set(0.6, 0, 0.12);
      rig.armR.rotation.set(0.6, 0, -0.12);
    }
    return;
  }

  const s = Math.sin(t * 4.6 + phase);

  if (!sitting) {
    // Relaxed chibi stroll or standing real-life activities (coffee, printing, archiving, washing)
    const bob = walking ? 0.022 * Math.abs(s) : 0.008 * Math.sin(t * 2.0 + phase);
    rig.body.position.y = 0.79 + bob;
    rig.head.position.y = 1.28 + bob;
    rig.armL.position.y = rig.armR.position.y = 0.93 + bob;
    rig.legL.position.y = rig.legR.position.y = 0.50;
    rig.legL.rotation.set(walking ? 0.42 * s : 0, 0, 0);
    rig.legR.rotation.set(walking ? -0.42 * s : 0, 0, 0);
    if (walking) {
      rig.armL.rotation.set(-0.35 * s, 0, -0.12);
      rig.armR.rotation.set(0.35 * s, 0, 0.12);
      rig.head.rotation.set(-0.03, 0.05 * Math.sin(t * 2.3 + phase), 0);
    } else if (act === 'washing') {
      // Gentle hand-washing motion over sink
      rig.armL.rotation.set(0.92 + 0.12 * Math.sin(t * 8 + phase), 0, 0.25);
      rig.armR.rotation.set(0.92 - 0.12 * Math.sin(t * 8 + phase), 0, -0.25);
      rig.head.rotation.set(-0.12, 0.08 * Math.sin(t * 2 + phase), 0);
    } else if (act === 'printing') {
      // Holding printed document stack & checking printer
      rig.armL.rotation.set(0.95, 0, 0.16);
      rig.armR.rotation.set(0.65 + 0.15 * Math.sin(t * 3 + phase), 0, -0.12);
      rig.head.rotation.set(-0.1, 0.2 * Math.sin(t * 1.1 + phase), 0);
    } else if (act === 'archiving') {
      // Checking high/low shelves with clipboard
      rig.armL.rotation.set(0.35, 0, -0.1);
      rig.armR.rotation.set(0.95, 0, -0.15);
      rig.head.rotation.set(0.18 * Math.sin(t * 1.3 + phase), 0.28 * Math.sin(t * 0.7 + phase), 0);
    } else if (act === 'presenting') {
      // Leader standing proudly in front of presentation TV, gesturing toward team & holding clipboard!
      const gesture = Math.sin(t * 3.4 + phase);
      rig.armL.rotation.set(0.88 + 0.32 * Math.max(0, gesture), 0, 0.28 + 0.12 * gesture);
      rig.armR.rotation.set(0.95, 0, -0.18);
      rig.head.rotation.set(0.04 * Math.sin(t * 2.2 + phase), 0.34 * Math.sin(t * 0.85 + phase), 0.04 * gesture);
    } else if (act === 'coffee' || holdingCoffee) {
      // Sipping coffee at Pantry
      rig.armL.rotation.set(0.12, 0, -0.12);
      rig.armR.rotation.set(1.0 + 0.16 * Math.sin(t * 1.8 + phase), 0, -0.22);
      rig.head.rotation.set(0.04, 0.18 * Math.sin(t * 0.8 + phase), 0);
    } else {
      rig.armL.rotation.set(0, 0, -0.12);
      rig.armR.rotation.set(0, 0, 0.12);
      rig.head.rotation.set(0.08, 0.16 * Math.sin(t * 0.65 + phase), 0);
    }
    rig.shadow.scale.setScalar(walking ? 1.0 - 0.05 * Math.abs(s) : 1.0);
  } else {
    // Seated on chair, bean bag, dining stool, meeting chair, or lounge sofa
    rig.legL.position.y = rig.legR.position.y = 0.54;
    rig.legL.rotation.set(1.32, 0, 0.04);
    rig.legR.rotation.set(1.32, 0, -0.04);
    rig.shadow.scale.setScalar(1.05);

    if (act === 'gaming') {
      // Enthusiastic console gaming on bean bag with 2-handed gamepad!
      const sway = 0.09 * Math.sin(t * 5.2 + phase);
      rig.body.position.y = 0.75 + 0.016 * Math.abs(Math.sin(t * 8 + phase));
      rig.head.position.y = 1.24 + 0.016 * Math.abs(Math.sin(t * 8 + phase));
      rig.armL.position.y = rig.armR.position.y = 0.89;
      rig.armL.rotation.set(1.08 + 0.08 * Math.sin(t * 14 + phase), 0, 0.28);
      rig.armR.rotation.set(1.08 + 0.08 * Math.sin(t * 14 + phase + 1.5), 0, -0.28);
      rig.head.rotation.set(-0.04, sway, sway * 0.6);
      rig.gamepad.rotation.z = sway * 1.4;
    } else if (act === 'chatting') {
      // Storytelling & nodding expressively with friends on Hub sofas!
      const talk = Math.sin(t * 4.2 + phase);
      rig.body.position.y = 0.76 + 0.01 * Math.sin(t * 2 + phase);
      rig.head.position.y = 1.25 + 0.01 * Math.sin(t * 2 + phase);
      rig.armL.position.y = rig.armR.position.y = 0.9;
      rig.armL.rotation.set(0.65 + 0.22 * Math.max(0, talk), 0, 0.16);
      rig.armR.rotation.set(0.65 + 0.22 * Math.max(0, -talk), 0, -0.16);
      rig.head.rotation.set(0.1 * Math.sin(t * 3.4 + phase), 0.28 * Math.sin(t * 1.1 + phase), 0.05 * talk);
    } else if (act === 'eating') {
      // Relaxed lunch at Kantin table
      const eat = Math.max(0, Math.sin(t * 1.9 + phase));
      rig.body.position.y = 0.76 + 0.008 * Math.sin(t * 1.8 + phase);
      rig.head.position.y = 1.25 + 0.008 * Math.sin(t * 1.8 + phase);
      rig.armL.position.y = rig.armR.position.y = 0.9;
      rig.armL.rotation.set(0.75, 0, 0.14);
      rig.armR.rotation.set(0.85 + 0.35 * eat, 0, -0.22);
      rig.head.rotation.set(-0.12 + 0.08 * eat, 0.15 * Math.sin(t * 0.8 + phase), 0);
    } else if (act === 'meeting') {
      // Focused meeting discussion with clipboard
      rig.body.position.y = 0.76 + 0.008 * Math.sin(t * 2 + phase);
      rig.head.position.y = 1.25 + 0.008 * Math.sin(t * 2 + phase);
      rig.armL.position.y = rig.armR.position.y = 0.9;
      rig.armL.rotation.set(0.82 + 0.15 * Math.max(0, Math.sin(t * 2.5 + phase)), 0, 0.14);
      rig.armR.rotation.set(0.92, 0, -0.16);
      rig.head.rotation.set(-0.04, 0.24 * Math.sin(t * 0.9 + phase), 0);
    } else if (busy) {
      const bounce = 0.012 * Math.abs(s);
      rig.body.position.y = 0.76 + bounce;
      rig.head.position.y = 1.25 + bounce;
      rig.armL.position.y = rig.armR.position.y = 0.90 + bounce;
      rig.armL.rotation.set(1.12 + 0.14 * Math.sin(t * 16 + phase), 0, 0.16);
      rig.armR.rotation.set(1.12 + 0.14 * Math.sin(t * 16 + phase + 2), 0, -0.16);
      rig.head.rotation.set(-0.08 - 0.04 * Math.sin(t * 3 + phase), 0.1 * Math.sin(t * 1.4 + phase), 0);
    } else if (activity === 'belajar') {
      const breathe = 0.008 * Math.sin(t * 1.8 + phase);
      rig.body.position.y = 0.76 + breathe;
      rig.head.position.y = 1.25 + breathe;
      rig.armL.position.y = rig.armR.position.y = 0.90 + breathe;
      rig.armL.rotation.set(0.92, 0, 0.18);
      rig.armR.rotation.set(0.92 + 0.18 * Math.max(0, Math.sin(t * 0.9 + phase)), 0, -0.18);
      rig.head.rotation.set(-0.22 - 0.04 * Math.sin(t * 1.2 + phase), -0.22, 0);
    } else {
      const breathe = 0.01 * Math.sin(t * 1.8 + phase);
      rig.body.position.y = 0.76 + breathe;
      rig.head.position.y = 1.25 + breathe;
      rig.armL.position.y = rig.armR.position.y = 0.90 + breathe;
      rig.armL.rotation.set(0.55, 0, 0.12);
      rig.armR.rotation.set(holdingCoffee ? 1.02 + 0.1 * Math.sin(t * 2 + phase) : 0.55, 0, holdingCoffee ? -0.22 : -0.12);
      rig.head.rotation.set(0.02 * Math.sin(t * 1.2 + phase), 0.35 * Math.sin(t * 0.45 + phase), 0.04 * Math.sin(t * 0.9 + phase));
    }
  }
}
