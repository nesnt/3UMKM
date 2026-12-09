"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  animateChibi,
  buildChibiCharacter,
  KATALOG_TAMPILAN,
  type ChibiRig,
  type PeranKatalog,
} from "@/components/office/character";
import type { TampilanAgen } from "@/components/office/config";
import {
  applyPemimpinSeatedPose,
  applyPemimpinThroneRig,
} from "@/components/office/pemimpinThrone";

export interface AgentSpotlight3DProps {
  agentKey: PeranKatalog;
  color: string;
  tampilan?: TampilanAgen;
}

function attachRoleProps(
  agentKey: PeranKatalog,
  rig: ChibiRig,
  color: string,
  track: <T extends { dispose(): void }>(x: T) => T
): THREE.Group[] {
  const customProps: THREE.Group[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T) => track(g);
  const mat = (
    c: string,
    extra?: THREE.MeshStandardMaterialParameters
  ) =>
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
    const mesh = new THREE.Mesh(geo(geom), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    g.add(mesh);
    return mesh;
  };

  if (agentKey === "pemimpin") {
    customProps.push(...applyPemimpinThroneRig(rig, color, track));
  } else if (agentKey === "kasir") {
    const edc = new THREE.Group();
    edc.position.set(-0.01, -0.25, -0.06);
    edc.rotation.set(-0.9, 0, 0);
    addMesh(edc, new THREE.BoxGeometry(0.13, 0.035, 0.21), mat("#1e293b", { metalness: 0.4 }), 0, 0, 0);
    addMesh(
      edc,
      new THREE.BoxGeometry(0.095, 0.038, 0.09),
      mat("#2dd4bf", { emissive: "#14b8a6", emissiveIntensity: 0.55 }),
      0,
      0.004,
      -0.035
    );
    addMesh(edc, new THREE.BoxGeometry(0.085, 0.014, 0.11), mat("#f8fafc"), 0, 0.01, -0.12, -0.2);
    rig.armR.add(edc);

    const coin = new THREE.Group();
    coin.position.set(0.01, -0.25, -0.05);
    addMesh(
      coin,
      new THREE.CylinderGeometry(0.068, 0.068, 0.022, 18),
      mat("#fbbf24", { emissive: "#d97706", emissiveIntensity: 0.35, metalness: 0.75 }),
      0,
      0,
      0,
      0,
      0,
      Math.PI / 2
    );
    rig.armL.add(coin);
    customProps.push(edc, coin);
  } else if (agentKey === "akuntan") {
    const calc = new THREE.Group();
    calc.position.set(-0.01, -0.24, -0.06);
    calc.rotation.set(-0.9, 0, 0);
    addMesh(calc, new THREE.BoxGeometry(0.14, 0.028, 0.19), mat("#334155"), 0, 0, 0);
    addMesh(
      calc,
      new THREE.BoxGeometry(0.11, 0.032, 0.055),
      mat("#fde047", { emissive: "#eab308", emissiveIntensity: 0.45 }),
      0,
      0.004,
      -0.05
    );
    addMesh(calc, new THREE.BoxGeometry(0.105, 0.032, 0.08), mat("#cbd5e1"), 0, 0.004, 0.035);
    rig.armR.add(calc);

    const ledger = new THREE.Group();
    ledger.position.set(0.02, -0.25, -0.05);
    ledger.rotation.set(-0.7, 0.2, 0);
    addMesh(ledger, new THREE.BoxGeometry(0.17, 0.04, 0.22), mat("#b45309"), 0, 0, 0);
    addMesh(ledger, new THREE.BoxGeometry(0.15, 0.032, 0.2), mat("#fef3c7"), 0.008, 0, 0);
    rig.armL.add(ledger);
    customProps.push(calc, ledger);
  } else if (agentKey === "copywriter") {
    const poster = new THREE.Group();
    poster.position.set(0.02, -0.24, -0.07);
    poster.rotation.set(-0.85, -0.15, 0);
    addMesh(poster, new THREE.BoxGeometry(0.19, 0.02, 0.24), mat("#f8fafc"), 0, 0, 0);
    addMesh(
      poster,
      new THREE.BoxGeometry(0.15, 0.024, 0.14),
      mat(color, { emissive: color, emissiveIntensity: 0.45 }),
      0,
      0.003,
      -0.02
    );
    rig.armL.add(poster);

    const pen = new THREE.Group();
    pen.position.set(0, -0.24, -0.05);
    pen.rotation.set(-0.45, 0, -0.25);
    addMesh(pen, new THREE.CylinderGeometry(0.022, 0.022, 0.28, 12), mat("#ec4899"), 0, 0, 0);
    addMesh(pen, new THREE.ConeGeometry(0.022, 0.06, 12), mat("#fef08a"), 0, 0.17, 0);
    rig.armR.add(pen);
    customProps.push(poster, pen);
  } else if (agentKey === "promo") {
    const mega = new THREE.Group();
    mega.position.set(0, -0.24, -0.09);
    mega.rotation.set(-Math.PI / 2 + 0.15, 0, 0);
    addMesh(mega, new THREE.CylinderGeometry(0.095, 0.03, 0.2, 16), mat("#f43f5e", { emissive: "#e11d48", emissiveIntensity: 0.35 }), 0, 0, 0);
    addMesh(mega, new THREE.CylinderGeometry(0.098, 0.098, 0.022, 16), mat("#f8fafc"), 0, 0.095, 0);
    rig.armR.add(mega);

    const tag = new THREE.Group();
    tag.position.set(0.01, -0.24, -0.05);
    tag.rotation.set(-0.8, 0, 0);
    addMesh(tag, new THREE.BoxGeometry(0.15, 0.024, 0.19), mat("#fbbf24", { emissive: "#f59e0b", emissiveIntensity: 0.4 }), 0, 0, 0);
    rig.armL.add(tag);
    customProps.push(mega, tag);
  } else if (agentKey === "balas_chat") {
    const phone = new THREE.Group();
    phone.position.set(-0.01, -0.25, -0.06);
    phone.rotation.set(-1.0, 0.15, 0);
    addMesh(phone, new THREE.BoxGeometry(0.12, 0.02, 0.22), mat("#0f172a"), 0, 0, 0);
    addMesh(
      phone,
      new THREE.BoxGeometry(0.1, 0.023, 0.19),
      mat("#38bdf8", { emissive: "#3a86ff", emissiveIntensity: 0.65 }),
      0,
      0.002,
      0
    );
    rig.armR.add(phone);

    const bubble = new THREE.Group();
    bubble.position.set(0.02, -0.24, -0.08);
    addMesh(
      bubble,
      new THREE.BoxGeometry(0.15, 0.11, 0.045),
      mat("#60a5fa", { emissive: "#3b82f6", emissiveIntensity: 0.45 }),
      0,
      0,
      0
    );
    rig.armL.add(bubble);
    customProps.push(phone, bubble);
  } else if (agentKey === "gudang") {
    const box = new THREE.Group();
    box.position.set(0, 0.02, -0.32);
    addMesh(box, new THREE.BoxGeometry(0.32, 0.24, 0.26), mat("#c28e5c", { roughness: 0.78 }), 0, 0, 0);
    addMesh(box, new THREE.BoxGeometry(0.325, 0.04, 0.06), mat("#f59e0b"), 0, 0.11, 0);
    addMesh(box, new THREE.BoxGeometry(0.1, 0.08, 0.01), mat("#f8fafc"), 0.07, 0.03, -0.132);
    rig.body.add(box);
    customProps.push(box);
  } else if (agentKey === "penjadwal") {
    const cal = new THREE.Group();
    cal.position.set(0.02, -0.24, -0.07);
    cal.rotation.set(-0.85, -0.18, 0);
    addMesh(cal, new THREE.BoxGeometry(0.21, 0.024, 0.19), mat("#f8fafc"), 0, 0, 0);
    addMesh(cal, new THREE.BoxGeometry(0.215, 0.03, 0.05), mat("#0ea5a4", { emissive: "#0d9488", emissiveIntensity: 0.45 }), 0, 0.004, -0.07);
    addMesh(cal, new THREE.BoxGeometry(0.04, 0.028, 0.04), mat("#fbbf24"), -0.05, 0.005, 0.01);
    addMesh(cal, new THREE.BoxGeometry(0.04, 0.028, 0.04), mat("#34d399"), 0.02, 0.005, 0.01);
    rig.armL.add(cal);
    customProps.push(cal);
  } else if (agentKey === "analis") {
    const board = new THREE.Group();
    board.position.set(0.02, -0.24, -0.07);
    board.rotation.set(-0.9, -0.2, 0);
    addMesh(board, new THREE.BoxGeometry(0.22, 0.022, 0.18), mat("#1e1b4b"), 0, 0, 0);
    addMesh(board, new THREE.BoxGeometry(0.03, 0.03, 0.06), mat("#a78bfa", { emissive: "#8b5cf6", emissiveIntensity: 0.6 }), -0.05, 0.006, 0.03);
    addMesh(board, new THREE.BoxGeometry(0.03, 0.03, 0.1), mat("#34d399", { emissive: "#10b981", emissiveIntensity: 0.6 }), 0, 0.006, 0.01);
    addMesh(board, new THREE.BoxGeometry(0.03, 0.03, 0.13), mat("#38bdf8", { emissive: "#0ea5e9", emissiveIntensity: 0.6 }), 0.05, 0.006, -0.005);
    rig.armL.add(board);

    const lens = new THREE.Group();
    lens.position.set(0, -0.24, -0.06);
    lens.rotation.set(-0.7, 0, 0);
    addMesh(lens, new THREE.CylinderGeometry(0.015, 0.015, 0.14, 10), mat("#94a3b8", { metalness: 0.7 }), 0, 0.04, 0);
    addMesh(lens, new THREE.TorusGeometry(0.065, 0.014, 8, 20), mat("#c084fc", { metalness: 0.5 }), 0, 0.16, 0);
    addMesh(lens, new THREE.CylinderGeometry(0.058, 0.058, 0.008, 16), mat("#bae6fd", { transparent: true, opacity: 0.45 }), 0, 0.16, 0, Math.PI / 2);
    rig.armR.add(lens);
    customProps.push(board, lens);
  }

  return customProps;
}

export function AgentSpotlight3D({
  agentKey,
  color,
  tampilan,
}: AgentSpotlight3DProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const agentPropsRef = useRef({ agentKey, color, tampilan });

  const sceneRefs = useRef<{
    turntable: THREE.Group | null;
    pedestalRing: THREE.Mesh | null;
    haloLight: THREE.PointLight | null;
    rig: ChibiRig | null;
    agentKey: PeranKatalog;
    disposables: Array<{ dispose(): void }>;
    targetColor: THREE.Color;
    enterProgress: number;
    enterSpinOffset: number;
    resetToFront: boolean;
    lastEnterTime: number;
  }>({
    turntable: null,
    pedestalRing: null,
    haloLight: null,
    rig: null,
    agentKey,
    disposables: [],
    targetColor: new THREE.Color(color || "#10b981"),
    enterProgress: 0,
    enterSpinOffset: 0.85,
    resetToFront: true,
    lastEnterTime: 0,
  });

  // Rebuild 3D character mesh + role props cleanly inside 1 WebGL context
  useEffect(() => {
    agentPropsRef.current = { agentKey, color, tampilan };
    const state = sceneRefs.current;
    const turntable = state.turntable;
    if (!turntable) return;

    if (state.rig) {
      turntable.remove(state.rig.root);
      state.rig = null;
    }
    state.disposables.forEach((d) => d.dispose());
    state.disposables = [];

    const preset = KATALOG_TAMPILAN[agentKey];
    const resolvedColor = color || preset?.warna || "#10b981";
    const resolvedTampilan = tampilan || preset?.tampilan;

    const track = <T extends { dispose(): void }>(item: T): T => {
      state.disposables.push(item);
      return item;
    };

    const rig = buildChibiCharacter({
      key: agentKey,
      index: 0,
      shirtColor: resolvedColor,
      tampilan: resolvedTampilan,
      track,
    });
    attachRoleProps(agentKey, rig, resolvedColor, track);
    rig.root.rotation.y = Math.PI;
    rig.root.position.set(0, 0, 0);
    rig.shadow.visible = false;
    turntable.add(rig.root);
    state.rig = rig;
    state.agentKey = agentKey;
    state.targetColor.set(resolvedColor);
    state.enterProgress = 0;
    state.enterSpinOffset = 0.85;
    state.resetToFront = true;
  }, [agentKey, color, tampilan]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    const camPos = new THREE.Vector3(0, 1.0, 3.35);
    const camLook = new THREE.Vector3(0, 0.92, 0);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    // Bright studio lighting with front facial fill
    const hemi = new THREE.HemisphereLight("#f8fafc", "#262c40", 1.35);
    scene.add(hemi);

    const frontFaceFill = new THREE.DirectionalLight("#ffffff", 1.15);
    frontFaceFill.position.set(0, 1.15, 4.0);
    scene.add(frontFaceFill);

    const keyLight = new THREE.DirectionalLight("#fff8ed", 1.35);
    keyLight.position.set(2.2, 2.9, 3.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#c7d2fe", 1.15);
    rimLight.position.set(-1.4, 2.8, -3.2);
    scene.add(rimLight);

    const initColor =
      agentPropsRef.current.color ||
      KATALOG_TAMPILAN[agentPropsRef.current.agentKey]?.warna ||
      "#10b981";

    const haloLight = new THREE.PointLight(initColor, 1.5, 5.5);
    haloLight.position.set(0, 1.3, -1.35);
    scene.add(haloLight);

    const stageDisposables: Array<{ dispose(): void }> = [];
    const trackStage = <T extends { dispose(): void }>(x: T): T => {
      stageDisposables.push(x);
      return x;
    };

    const baseGeo = trackStage(new THREE.CylinderGeometry(1.0, 1.14, 0.14, 40));
    const baseMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: "#141722",
        roughness: 0.35,
        metalness: 0.55,
      })
    );
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, -0.07, 0);
    scene.add(baseMesh);

    const topDiscGeo = trackStage(new THREE.CylinderGeometry(0.92, 0.92, 0.02, 40));
    const topDiscMat = trackStage(
      new THREE.MeshStandardMaterial({
        color: "#1e2334",
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const topDisc = new THREE.Mesh(topDiscGeo, topDiscMat);
    topDisc.position.set(0, 0.005, 0);
    scene.add(topDisc);

    const ringGeo = trackStage(new THREE.RingGeometry(0.9, 0.955, 48));
    const ringMat = trackStage(
      new THREE.MeshBasicMaterial({
        color: initColor,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    const pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    pedestalRing.rotation.x = -Math.PI / 2;
    pedestalRing.position.set(0, 0.018, 0);
    scene.add(pedestalRing);

    const turntable = new THREE.Group();
    const REST_YAW = 0;
    turntable.rotation.y = REST_YAW;
    scene.add(turntable);

    const stateRef = sceneRefs.current;
    stateRef.turntable = turntable;
    stateRef.pedestalRing = pedestalRing;
    stateRef.haloLight = haloLight;

    const { agentKey: initKey, tampilan: initTampilan } = agentPropsRef.current;
    const trackChar = <T extends { dispose(): void }>(x: T): T => {
      stateRef.disposables.push(x);
      return x;
    };
    const initRig = buildChibiCharacter({
      key: initKey,
      index: 0,
      shirtColor: initColor,
      tampilan: initTampilan || KATALOG_TAMPILAN[initKey]?.tampilan,
      track: trackChar,
    });
    attachRoleProps(initKey, initRig, initColor, trackChar);
    initRig.root.rotation.y = Math.PI;
    initRig.shadow.visible = false;
    turntable.add(initRig.root);
    stateRef.rig = initRig;
    stateRef.agentKey = initKey;

    let targetYaw = REST_YAW;
    let currentYaw = REST_YAW;
    let dragging = false;
    let dragStartX = 0;
    let dragStartYaw = REST_YAW;
    let lastInteractionTime = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartYaw = targetYaw;
      lastInteractionTime = performance.now();
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      targetYaw = dragStartYaw + dx * 0.012;
      lastInteractionTime = performance.now();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if capture already released
      }
      canvas.style.cursor = "grab";
    };

    const onDoubleClick = () => {
      targetYaw = REST_YAW;
      lastInteractionTime = performance.now();
    };

    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("dblclick", onDoubleClick);

    const clock = new THREE.Clock();
    let visible = false;
    let rafId = 0;
    let lastFrame = 0;

    const poseCharacter = (rig: ChibiRig, role: PeranKatalog, t: number) => {
      animateChibi(rig, t, 0.4, {
        sitting: false,
        walking: false,
        activity: "siaga",
        reduce: reduceMotion,
        action: "idle",
        isLive: true,
      });

      const sway = reduceMotion ? 0 : Math.sin(t * 2.0);
      const breathe = reduceMotion ? 0 : Math.sin(t * 1.7);

      if (role === "pemimpin") {
        applyPemimpinSeatedPose(rig, breathe, sway);
      } else {
        rig.body.rotation.set(0, 0, 0);
        if (role === "gudang") {
          rig.armL.rotation.set(1.02, 0, 0.34);
          rig.armR.rotation.set(1.02, 0, -0.34);
          rig.head.rotation.set(0.04, 0.15 * Math.sin(t * 0.9), 0);
        } else if (role === "promo") {
          rig.armR.rotation.set(1.22 + 0.12 * sway, 0, -0.12);
          rig.armL.rotation.set(0.7 + 0.15 * sway, 0, 0.24);
          rig.head.rotation.set(0.05, 0.12 * Math.sin(t * 1.4), 0.04 * sway);
        } else if (role === "copywriter") {
          rig.armL.rotation.set(0.88, 0, 0.16);
          rig.armR.rotation.set(0.95 + 0.16 * sway, 0, -0.25);
          rig.head.rotation.set(0.02, 0.16 * Math.sin(t * 0.9), 0.04 * sway);
        } else {
          rig.armL.rotation.set(0.82 + 0.06 * sway, 0, 0.14);
          rig.armR.rotation.set(0.94 + 0.08 * sway, 0, -0.18);
          rig.head.rotation.set(0.02, 0.15 * Math.sin(t * 0.8), 0);
        }
      }
    };

    const drawFrame = () => {
      const t = clock.getElapsedTime();
      const now = performance.now();

      if (stateRef.resetToFront) {
        targetYaw = REST_YAW;
        currentYaw = REST_YAW;
        stateRef.lastEnterTime = now;
        stateRef.resetToFront = false;
      }

      // Keep character facing front with a gentle showcase sway when idle;
      // user can drag anytime for full 360° inspection.
      const idleSway =
        !dragging && !reduceMotion && now - lastInteractionTime > 2600 && now - stateRef.lastEnterTime > 1200
          ? Math.sin((now - stateRef.lastEnterTime - 1200) * 0.0012) * 0.14
          : 0;

      // Smoothly transition camera angle: dramatic low-angle throne framing for Bima vs studio framing for specialists
      const wantPos =
        stateRef.agentKey === "pemimpin"
          ? new THREE.Vector3(0, 0.95, 3.65)
          : new THREE.Vector3(0, 1.1, 2.86);
      const wantLook =
        stateRef.agentKey === "pemimpin"
          ? new THREE.Vector3(0, 0.96, 0)
          : new THREE.Vector3(0, 0.84, 0);
      camPos.lerp(wantPos, 0.12);
      camLook.lerp(wantLook, 0.12);
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      if (stateRef.enterProgress < 1) {
        stateRef.enterProgress = Math.min(1, stateRef.enterProgress + 0.085);
      }
      stateRef.enterSpinOffset *= 0.84;

      const ease = 1 - Math.pow(1 - stateRef.enterProgress, 3);
      const scale = reduceMotion ? 1 : 0.85 + 0.15 * ease;
      turntable.scale.setScalar(scale);
      turntable.position.y = reduceMotion ? 0 : -0.12 * (1 - ease);

      currentYaw += (targetYaw + idleSway - currentYaw) * 0.14;
      turntable.rotation.y =
        currentYaw + (reduceMotion ? 0 : stateRef.enterSpinOffset);

      ringMat.color.lerp(stateRef.targetColor, 0.14);
      haloLight.color.lerp(stateRef.targetColor, 0.14);

      if (stateRef.rig) {
        poseCharacter(stateRef.rig, stateRef.agentKey, t);
      }

      ringMat.opacity = 0.65 + (reduceMotion ? 0.15 : 0.25 * Math.sin(t * 2.5));
      renderer.render(scene, camera);
    };

    const loop = (now = 0) => {
      if (!visible) return;
      if (now - lastFrame >= 33) {
        lastFrame = now;
        drawFrame();
      }
      rafId = requestAnimationFrame(loop);
    };

    const onResize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      drawFrame();
    };

    const ro = new ResizeObserver(onResize);
    ro.observe(wrap);
    onResize();

    const io = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries[0]?.isIntersecting ?? false;
        const becameVisible = !visible && nextVisible;
        visible = nextVisible;
        if (becameVisible) {
          stateRef.resetToFront = true;
          stateRef.enterProgress = 0;
          stateRef.enterSpinOffset = 0.85;
        }
        cancelAnimationFrame(rafId);
        if (visible && !reduceMotion) {
          loop();
        } else if (visible) {
          drawFrame();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("dblclick", onDoubleClick);
      if (stateRef.rig) {
        turntable.remove(stateRef.rig.root);
        stateRef.rig = null;
      }
      stateRef.disposables.forEach((d) => d.dispose());
      stateRef.disposables = [];
      stageDisposables.forEach((d) => d.dispose());
      stateRef.turntable = null;
      stateRef.pedestalRing = null;
      stateRef.haloLight = null;
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={wrapRef} className="nl-id-stage3d">
      <canvas ref={canvasRef} aria-label="Model 3D Agent Nova" />
      <span className="nl-id-drag-hint" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 7.5C6.2 5.2 13.8 5.2 15.5 7.5M14 5.5L16 7.7L13.5 9.2" />
          <path d="M15.5 12.5C13.8 14.8 6.2 14.8 4.5 12.5M6 14.5L4 12.3L6.5 10.8" />
        </svg>
        Putar 360°
      </span>
    </div>
  );
}
