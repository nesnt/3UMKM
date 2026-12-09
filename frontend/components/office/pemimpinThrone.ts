import * as THREE from "three";
import type { ChibiRig } from "./character";

type Disposable = { dispose(): void };
type TrackFn = <T extends Disposable>(item: T) => T;

export function addSegmentLimb(
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  track: TrackFn
) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.01, dir.length());
  const mesh = new THREE.Mesh(
    track(
      new THREE.CapsuleGeometry(radius, Math.max(0.01, len - radius * 0.4), 6, 12)
    ),
    material
  );
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  parent.add(mesh);
  return mesh;
}

/**
 * Builds the high-back Obsidian & Gold Executive Throne for Bima (Pemimpin).
 */
export function buildExecutiveThrone(
  accentColor: string,
  track: TrackFn
): THREE.Group {
  const throne = new THREE.Group();
  const geo = <T extends THREE.BufferGeometry>(g: T) => track(g);
  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: "#151824",
      roughness: 0.42,
      metalness: 0.48,
    })
  );
  const slateMat = track(
    new THREE.MeshStandardMaterial({
      color: "#22273a",
      roughness: 0.36,
      metalness: 0.4,
    })
  );
  const cushionMat = track(
    new THREE.MeshStandardMaterial({
      color: "#1b2030",
      roughness: 0.65,
      metalness: 0.15,
    })
  );
  const neonTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.3,
    })
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: "#f59e0b",
      emissive: "#d97706",
      emissiveIntensity: 0.32,
      roughness: 0.28,
      metalness: 0.75,
    })
  );

  const add = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const mesh = new THREE.Mesh(geo(g), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    throne.add(mesh);
    return mesh;
  };

  // Pedestal base plinth & cushioned seat
  add(new THREE.BoxGeometry(0.92, 0.42, 0.56), obsidianMat, 0, 0.21, 0.16);
  add(new THREE.BoxGeometry(0.66, 0.1, 0.52), cushionMat, 0, 0.46, 0.14);
  add(new THREE.BoxGeometry(0.58, 0.025, 0.025), neonTrimMat, 0, 0.39, -0.12);

  // Monumental angled twin monolith armrests (+X & -X)
  [-1, 1].forEach((side) => {
    add(new THREE.BoxGeometry(0.2, 0.76, 0.58), obsidianMat, side * 0.42, 0.38, 0.12);
    add(new THREE.BoxGeometry(0.22, 0.06, 0.6), slateMat, side * 0.42, 0.76, 0.12);
    add(new THREE.BoxGeometry(0.14, 0.54, 0.03), slateMat, side * 0.42, 0.38, -0.175);
    add(new THREE.BoxGeometry(0.024, 0.42, 0.036), neonTrimMat, side * 0.42, 0.38, -0.18);
    add(
      new THREE.BoxGeometry(0.055, 0.055, 0.038),
      goldMat,
      side * 0.42,
      0.64,
      -0.182,
      0,
      0,
      Math.PI / 4
    );
  });

  // High stepped regal backrest
  add(new THREE.BoxGeometry(0.76, 1.38, 0.16), obsidianMat, 0, 1.06, 0.42);
  add(new THREE.BoxGeometry(0.58, 1.24, 0.18), cushionMat, 0, 1.06, 0.4);
  [-1, 1].forEach((side) => {
    add(
      new THREE.BoxGeometry(0.16, 1.18, 0.14),
      slateMat,
      side * 0.42,
      1.12,
      0.38,
      0,
      0,
      side * -0.06
    );
    add(new THREE.BoxGeometry(0.03, 0.96, 0.16), neonTrimMat, side * 0.33, 1.16, 0.38);
  });

  // Apex Nova Crown Crest at the top of the throne
  add(new THREE.BoxGeometry(0.32, 0.28, 0.18), obsidianMat, 0, 1.84, 0.42, 0, 0, Math.PI / 4);
  add(new THREE.BoxGeometry(0.16, 0.16, 0.2), goldMat, 0, 1.88, 0.41, 0, 0, Math.PI / 4);
  add(new THREE.BoxGeometry(0.1, 0.1, 0.22), neonTrimMat, 0, 1.88, 0.405, 0, 0, Math.PI / 4);

  return throne;
}

/**
 * Equips Bima's chibi rig with the Executive Throne, bespoke seated 2-segment limbs,
 * dark shades, and gold boss badge.
 */
export function applyPemimpinThroneRig(
  rig: ChibiRig,
  accentColor: string,
  track: TrackFn
): THREE.Group[] {
  const customProps: THREE.Group[] = [];
  const mat = (c: string, extra?: THREE.MeshStandardMaterialParameters) =>
    track(
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.45,
        metalness: 0.12,
        ...extra,
      })
    );

  const addMesh = (
    g: THREE.Object3D,
    geom: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const mesh = new THREE.Mesh(track(geom), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
    return mesh;
  };

  // 1. High-back Executive Throne behind Bima
  const throne = buildExecutiveThrone(accentColor, track);
  rig.root.add(throne);
  customProps.push(throne);

  // 2. Hide default rigid standing limbs; build seated 2-segment limbs
  rig.legL.visible = false;
  rig.legR.visible = false;
  rig.armL.visible = false;
  rig.armR.visible = false;

  const suitMat = mat("#1f2430", { roughness: 0.58 });
  const cuffMat = mat("#fffdf9", { roughness: 0.55 });
  const pantsMat = mat("#2b2540", { roughness: 0.68 });
  const shoeMat = mat("#181622", { roughness: 0.35, metalness: 0.25 });
  const shoeSoleMat = mat("#f4f1ea", { roughness: 0.65 });
  const skinMat = mat("#e8b896", { roughness: 0.55 });

  // Wide confident seated legs
  const legsGroup = new THREE.Group();
  const hipL = new THREE.Vector3(-0.11, 0.5, 0.14);
  const kneeL = new THREE.Vector3(-0.27, 0.48, -0.2);
  const ankleL = new THREE.Vector3(-0.29, 0.08, -0.28);
  addSegmentLimb(legsGroup, hipL, kneeL, 0.068, pantsMat, track);
  addSegmentLimb(legsGroup, kneeL, ankleL, 0.062, pantsMat, track);

  const hipR = new THREE.Vector3(0.11, 0.5, 0.14);
  const kneeR = new THREE.Vector3(0.27, 0.48, -0.18);
  const ankleR = new THREE.Vector3(0.28, 0.08, -0.25);
  addSegmentLimb(legsGroup, hipR, kneeR, 0.068, pantsMat, track);
  addSegmentLimb(legsGroup, kneeR, ankleR, 0.062, pantsMat, track);

  const shoeL = addMesh(
    legsGroup,
    new THREE.CapsuleGeometry(0.058, 0.09, 6, 10),
    shoeMat,
    -0.29,
    0.045,
    -0.32,
    Math.PI / 2,
    0.2,
    0
  );
  shoeL.scale.set(1, 1, 0.8);
  addMesh(
    legsGroup,
    new THREE.BoxGeometry(0.095, 0.018, 0.15),
    shoeSoleMat,
    -0.29,
    0.01,
    -0.32,
    0,
    -0.2,
    0
  );

  const shoeR = addMesh(
    legsGroup,
    new THREE.CapsuleGeometry(0.058, 0.09, 6, 10),
    shoeMat,
    0.28,
    0.045,
    -0.29,
    Math.PI / 2,
    -0.22,
    0
  );
  shoeR.scale.set(1, 1, 0.8);
  addMesh(
    legsGroup,
    new THREE.BoxGeometry(0.095, 0.018, 0.15),
    shoeSoleMat,
    0.28,
    0.01,
    -0.29,
    0,
    0.22,
    0
  );

  rig.poseGroup.add(legsGroup);
  customProps.push(legsGroup);

  // 3. Sovereign Arms (chin-propping + draped over armrest)
  const armsGroup = new THREE.Group();
  const shR = new THREE.Vector3(0.22, 0.86, 0.15);
  const elbR = new THREE.Vector3(0.41, 0.8, 0.04);
  const handR = new THREE.Vector3(0.26, 1.09, -0.04);
  addSegmentLimb(armsGroup, shR, elbR, 0.056, suitMat, track);
  addSegmentLimb(armsGroup, elbR, handR, 0.052, suitMat, track);
  addMesh(armsGroup, new THREE.SphereGeometry(0.058, 12, 10), skinMat, handR.x, handR.y, handR.z);

  const shL = new THREE.Vector3(-0.22, 0.89, 0.18);
  const elbL = new THREE.Vector3(-0.37, 0.82, 0.08);
  const wristL = new THREE.Vector3(-0.43, 0.78, -0.14);
  addSegmentLimb(armsGroup, shL, elbL, 0.056, suitMat, track);
  addSegmentLimb(armsGroup, elbL, wristL, 0.052, suitMat, track);
  addMesh(
    armsGroup,
    new THREE.CylinderGeometry(0.055, 0.055, 0.024, 12),
    cuffMat,
    -0.42,
    0.785,
    -0.11,
    Math.PI / 2
  );
  addMesh(armsGroup, new THREE.SphereGeometry(0.058, 12, 10), skinMat, -0.435, 0.74, -0.17);

  rig.poseGroup.add(armsGroup);
  customProps.push(armsGroup);

  // 4. Cool executive dark shades + golden boss badge on chest
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.015, -0.282);
  const frameMat = mat("#0f172a", { roughness: 0.2, metalness: 0.7 });
  const lensMat = mat("#090d16", {
    roughness: 0.08,
    metalness: 0.85,
    emissive: "#064e3b",
    emissiveIntensity: 0.35,
  });
  addMesh(glasses, new THREE.BoxGeometry(0.16, 0.08, 0.025), frameMat, -0.105, 0, 0);
  addMesh(glasses, new THREE.BoxGeometry(0.16, 0.08, 0.025), frameMat, 0.105, 0, 0);
  addMesh(glasses, new THREE.BoxGeometry(0.14, 0.06, 0.028), lensMat, -0.105, 0, -0.002);
  addMesh(glasses, new THREE.BoxGeometry(0.14, 0.06, 0.028), lensMat, 0.105, 0, -0.002);
  addMesh(glasses, new THREE.BoxGeometry(0.06, 0.02, 0.02), frameMat, 0, 0.01, 0);
  rig.head.add(glasses);

  addMesh(
    rig.body,
    new THREE.CylinderGeometry(0.032, 0.032, 0.015, 6),
    mat("#f59e0b", { emissive: "#f59e0b", emissiveIntensity: 0.45, metalness: 0.7 }),
    -0.1,
    0.08,
    -0.17,
    Math.PI / 2
  );
  customProps.push(glasses);

  return customProps;
}

/**
 * Applies Bima's sovereign seated torso, head, and expression transforms.
 */
export function applyPemimpinSeatedPose(rig: ChibiRig, breathe = 0, sway = 0) {
  rig.body.position.set(0.02, 0.72 + 0.008 * breathe, 0.13);
  rig.body.rotation.set(-0.14, 0.08, -0.07);
  rig.head.position.set(0.06, 1.18 + 0.008 * breathe, 0.09);
  rig.head.rotation.set(0.06, -0.14 + 0.04 * sway, -0.14);
  rig.browL.rotation.z = -0.16;
  rig.browR.rotation.z = 0.22;
  rig.mouth.scale.set(0.95, 0.75, 1);
}

/**
 * Equips an inactive agent with a sleek dark waiting armchair, crossed legs,
 * and clasped hands under the chin ("menunggu giliran").
 */
export function applyWaitingSeatedRig(
  rig: ChibiRig,
  shirtColor: string,
  track: TrackFn
): THREE.Group[] {
  const customProps: THREE.Group[] = [];
  const mat = (c: string, extra?: THREE.MeshStandardMaterialParameters) =>
    track(
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.55,
        metalness: 0.18,
        ...extra,
      })
    );

  const addMesh = (
    g: THREE.Object3D,
    geom: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const mesh = new THREE.Mesh(track(geom), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
    return mesh;
  };

  // 1. Sleek dark waiting chair with vertical slatted backrest
  const chair = new THREE.Group();
  const frameMat = mat("#141722", { roughness: 0.48, metalness: 0.35 });
  const ribMat = mat("#23283a", { roughness: 0.42, metalness: 0.3 });
  const cushionMat = mat("#1c2030", { roughness: 0.68, metalness: 0.12 });

  addMesh(chair, new THREE.BoxGeometry(0.76, 0.36, 0.5), frameMat, 0, 0.18, 0.14);
  addMesh(chair, new THREE.BoxGeometry(0.62, 0.08, 0.46), cushionMat, 0, 0.4, 0.13);

  [-1, 1].forEach((side) => {
    addMesh(chair, new THREE.BoxGeometry(0.14, 0.64, 0.5), frameMat, side * 0.36, 0.32, 0.12);
    addMesh(chair, new THREE.BoxGeometry(0.16, 0.05, 0.52), ribMat, side * 0.36, 0.65, 0.12);
  });

  addMesh(chair, new THREE.BoxGeometry(0.72, 1.24, 0.1), frameMat, 0, 0.98, 0.4);
  [-0.24, -0.12, 0, 0.12, 0.24].forEach((x) => {
    addMesh(chair, new THREE.BoxGeometry(0.035, 1.16, 0.04), ribMat, x, 1.0, 0.34);
  });

  rig.root.add(chair);
  customProps.push(chair);

  // 2. Hide default rigid limbs
  rig.legL.visible = false;
  rig.legR.visible = false;
  rig.armL.visible = false;
  rig.armR.visible = false;

  const sleeveMat = mat(shirtColor, { roughness: 0.55 });
  const pantsMat = mat("#242236", { roughness: 0.68 });
  const shoeMat = mat("#181622", { roughness: 0.38, metalness: 0.22 });
  const shoeSoleMat = mat("#e5e7eb", { roughness: 0.65 });
  const skinMat = mat("#e8b896", { roughness: 0.55 });

  // 3. Crossed legs (left knee raised & crossed over right leg)
  const legsGroup = new THREE.Group();
  const hipR = new THREE.Vector3(0.12, 0.45, 0.12);
  const kneeR = new THREE.Vector3(0.14, 0.44, -0.22);
  const ankleR = new THREE.Vector3(0.12, 0.07, -0.26);
  addSegmentLimb(legsGroup, hipR, kneeR, 0.064, pantsMat, track);
  addSegmentLimb(legsGroup, kneeR, ankleR, 0.058, pantsMat, track);

  const shoeR = addMesh(
    legsGroup,
    new THREE.CapsuleGeometry(0.055, 0.085, 6, 10),
    shoeMat,
    0.12,
    0.04,
    -0.3,
    Math.PI / 2,
    -0.06,
    0
  );
  shoeR.scale.set(1, 1, 0.8);
  addMesh(legsGroup, new THREE.BoxGeometry(0.09, 0.016, 0.14), shoeSoleMat, 0.12, 0.01, -0.3, 0, 0.06, 0);

  const hipL = new THREE.Vector3(-0.12, 0.46, 0.12);
  const kneeL = new THREE.Vector3(0.04, 0.54, -0.24);
  const ankleL = new THREE.Vector3(0.24, 0.16, -0.28);
  addSegmentLimb(legsGroup, hipL, kneeL, 0.064, pantsMat, track);
  addSegmentLimb(legsGroup, kneeL, ankleL, 0.058, pantsMat, track);

  const shoeL = addMesh(
    legsGroup,
    new THREE.CapsuleGeometry(0.055, 0.085, 6, 10),
    shoeMat,
    0.26,
    0.13,
    -0.32,
    Math.PI / 2,
    -0.24,
    0
  );
  shoeL.scale.set(1, 1, 0.8);
  addMesh(legsGroup, new THREE.BoxGeometry(0.09, 0.016, 0.14), shoeSoleMat, 0.26, 0.1, -0.32, 0, 0.24, 0);

  rig.poseGroup.add(legsGroup);
  customProps.push(legsGroup);

  // 4. Elbows resting outward, hands clasped together in front of chin
  const armsGroup = new THREE.Group();
  const shL = new THREE.Vector3(-0.21, 0.84, 0.02);
  const elbL = new THREE.Vector3(-0.36, 0.69, -0.1);
  const handL = new THREE.Vector3(-0.04, 0.99, -0.34);
  addSegmentLimb(armsGroup, shL, elbL, 0.054, sleeveMat, track);
  addSegmentLimb(armsGroup, elbL, handL, 0.048, sleeveMat, track);
  addMesh(armsGroup, new THREE.SphereGeometry(0.052, 12, 10), skinMat, handL.x, handL.y, handL.z);

  const shR = new THREE.Vector3(0.21, 0.84, 0.02);
  const elbR = new THREE.Vector3(0.36, 0.69, -0.1);
  const handR = new THREE.Vector3(0.04, 0.99, -0.34);
  addSegmentLimb(armsGroup, shR, elbR, 0.054, sleeveMat, track);
  addSegmentLimb(armsGroup, elbR, handR, 0.048, sleeveMat, track);
  addMesh(armsGroup, new THREE.SphereGeometry(0.052, 12, 10), skinMat, handR.x, handR.y, handR.z);

  rig.poseGroup.add(armsGroup);
  customProps.push(armsGroup);

  // 5. Leaned forward, head bowed slightly, eyes closed calmly waiting
  rig.body.position.set(0, 0.72, 0.06);
  rig.body.rotation.set(-0.22, 0, 0);
  rig.head.position.set(0, 1.15, -0.08);
  rig.head.rotation.set(-0.24, 0, 0);
  rig.eyeL.visible = false;
  rig.eyeR.visible = false;
  rig.eyeClosedL.visible = true;
  rig.eyeClosedR.visible = true;
  rig.browL.rotation.z = 0.08;
  rig.browR.rotation.z = -0.08;
  rig.mouth.scale.set(0.65, 0.7, 1);
  rig.statusRing.visible = false;

  return customProps;
}
