"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface AuthOfficeSceneProps {
  paused?: boolean;
  isRegisterActive?: boolean;
}

export function AuthOfficeScene({
  paused = false,
  isRegisterActive = false,
}: AuthOfficeSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const isRegisterRef = useRef(isRegisterActive);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    isRegisterRef.current = isRegisterActive;
  }, [isRegisterActive]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const getSize = () => ({
      w: parent.clientWidth || window.innerWidth,
      h: parent.clientHeight || window.innerHeight,
    });
    const s0 = getSize();
    const FY = -1.2;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131418);
    scene.fog = new THREE.Fog(0x131418, 17, 38);

    const cam = new THREE.PerspectiveCamera(36, s0.w / s0.h, 0.1, 60);
    const CY = 9.6;
    cam.position.set(0, CY, 9.2);
    cam.lookAt(0, -0.2, -0.9);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(s0.w, s0.h, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Lights
    scene.add(new THREE.AmbientLight(0xaab4d8, 0.62));
    const sun = new THREE.DirectionalLight(0xf2f5ff, 0.95);
    sun.position.set(5, 14, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      near: 2,
      far: 32,
      left: -12,
      right: 12,
      top: 9,
      bottom: -9,
    });
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x8fa8ff, 0.3);
    rim.position.set(-7, 8, -5);
    scene.add(rim);

    // Helpers
    const M = (c: number, o?: THREE.MeshStandardMaterialParameters) =>
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });

    const box = (
      p: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      c: number,
      x: number,
      y: number,
      z: number,
      o?: THREE.MeshStandardMaterialParameters
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o));
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      p.add(m);
      return m;
    };

    const cyl = (
      p: THREE.Object3D,
      rt: number,
      rb: number,
      h: number,
      c: number,
      x: number,
      y: number,
      z: number,
      o?: THREE.MeshStandardMaterialParameters
    ) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, 22),
        M(c, o)
      );
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      p.add(m);
      return m;
    };

    const sph = (
      p: THREE.Object3D,
      r: number,
      c: number,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1
    ) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), M(c));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      p.add(m);
      return m;
    };

    const glowTex = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d");
      if (x) {
        const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
        g.addColorStop(0, "rgba(235,240,255,.95)");
        g.addColorStop(0.5, "rgba(200,212,255,.4)");
        g.addColorStop(1, "rgba(200,212,255,0)");
        x.fillStyle = g;
        x.fillRect(0, 0, 64, 64);
      }
      return new THREE.CanvasTexture(c);
    };

    // Floor & walls
    const fc = document.createElement("canvas");
    fc.width = fc.height = 128;
    const fx = fc.getContext("2d");
    if (fx) {
      fx.fillStyle = "#1b1d24";
      fx.fillRect(0, 0, 128, 128);
      fx.strokeStyle = "rgba(255,255,255,.07)";
      fx.lineWidth = 2;
      fx.strokeRect(0, 0, 128, 128);
    }
    const ft = new THREE.CanvasTexture(fc);
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(22, 14);
    ft.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 28),
      new THREE.MeshStandardMaterial({
        map: ft,
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FY;
    floor.receiveShadow = true;
    scene.add(floor);

    box(scene, 40, 5, 0.4, 0x1d1f27, 0, FY + 2.5, -6.3);
    box(scene, 32, 0.35, 0.05, 0x8fa8ff, 0, 1.5, -6.07, {
      emissive: 0x8fa8ff,
      emissiveIntensity: 0.55,
    });
    box(scene, 32, 0.08, 0.05, 0xf2f5ff, 0, 0.95, -6.07, {
      emissive: 0xf2f5ff,
      emissiveIntensity: 0.35,
    });

    const V3 = THREE.Vector3;
    const limb = (
      p: THREE.Object3D,
      a: THREE.Vector3,
      b: THREE.Vector3,
      r: number,
      c: number
    ) => {
      const d = new V3().subVectors(b, a);
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, d.length(), 10),
        M(c)
      );
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize());
      m.castShadow = true;
      p.add(m);
    };

    box(scene, 11.8, 0.04, 4.8, 0x22242c, 0, FY + 0.02, 0.4);
    [-1, 1].forEach((sg) => {
      box(scene, 0.4, 3.4, 11.8, 0x1d1f27, 7.9 * sg, FY + 1.7, -0.4);
      box(scene, 0.55, 0.12, 11.9, 0x2f323d, 7.9 * sg, FY + 3.46, -0.4);
      box(scene, 0.05, 0.08, 11.4, 0x8fa8ff, 7.66 * sg, FY + 0.35, -0.4, {
        emissive: 0x8fa8ff,
        emissiveIntensity: 0.9,
      });
    });
    box(scene, 16.2, 1, 0.4, 0x1d1f27, 0, FY + 0.5, 5.3);
    box(scene, 16.3, 0.1, 0.55, 0x2f323d, 0, FY + 1.05, 5.3);

    const slG = new THREE.BoxGeometry(0.1, 3.2, 0.08);
    const slM = M(0x4a3a2e, { roughness: 0.7 });
    for (let i = 0; i < 75; i++) {
      const m = new THREE.Mesh(slG, slM);
      m.position.set(-7.4 + i * 0.2, FY + 1.7, -6.06);
      m.receiveShadow = true;
      scene.add(m);
    }
    box(scene, 0.1, 2.6, 1.4, 0x4a3a2e, 7.66, FY + 1.3, -4.6);
    box(scene, 0.06, 0.06, 0.3, 0xb1b3bb, 7.6, FY + 1.2, -4.1, {
      metalness: 0.8,
    });

    // Dynamic screen textures
    const slideTex = (variant: number) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 288;
      const x = c.getContext("2d");
      if (x) {
        x.fillStyle = "#17181c";
        x.fillRect(0, 0, 512, 288);
        x.strokeStyle = "rgba(220,227,255,.5)";
        x.lineWidth = 3;
        x.strokeRect(2, 2, 508, 284);
        x.fillStyle = "#fff";
        x.fillRect(28, 26, 170, 16);
        x.fillStyle = "#8f97b3";
        x.fillRect(28, 52, 240, 9);
        if (variant === 0) {
          for (let i = 0; i < 7; i++) {
            const h = 40 + ((i * 41) % 110);
            x.fillStyle = i % 3 ? "#8f97b3" : "#fefefe";
            x.fillRect(34 + i * 40, 262 - h, 26, h);
          }
          x.strokeStyle = "#8be2b4";
          x.lineWidth = 4;
          x.beginPath();
          for (let i = 0; i < 8; i++) {
            const y = 170 - ((i * 47) % 80) - i * 6;
            if (i) x.lineTo(330 + i * 22, y);
            else x.moveTo(330 + i * 22, y);
          }
          x.stroke();
          x.fillStyle = "#454b5e";
          x.fillRect(330, 200, 150, 8);
          x.fillRect(330, 220, 110, 8);
          x.fillRect(330, 240, 130, 8);
        } else if (variant === 1) {
          ["#8be2b4", "#dce3ff", "#ff9a9a"].forEach((col, k) => {
            const bx = 28 + k * 158;
            x.fillStyle = "#23252d";
            x.fillRect(bx, 82, 144, 174);
            x.fillStyle = col;
            x.fillRect(bx, 82, 144, 18);
            x.fillStyle = "#fefefe";
            x.fillRect(bx + 14, 118, 74, 14);
            x.fillStyle = "#5d667d";
            x.fillRect(bx + 14, 148, 112, 8);
            x.fillRect(bx + 14, 168, 90, 8);
            x.fillRect(bx + 14, 188, 104, 8);
            x.fillStyle = col;
            x.fillRect(bx + 14, 220, 56, 16);
          });
        } else {
          x.strokeStyle = "#dce3ff";
          x.lineWidth = 14;
          x.beginPath();
          x.arc(130, 175, 62, 0, Math.PI * 1.35);
          x.stroke();
          x.strokeStyle = "#8be2b4";
          x.lineWidth = 14;
          x.beginPath();
          x.arc(130, 175, 62, Math.PI * 1.35, Math.PI * 1.9);
          x.stroke();
          x.fillStyle = "#fefefe";
          x.fillRect(235, 96, 240, 24);
          x.fillStyle = "#8be2b4";
          x.fillRect(235, 138, 185, 12);
          x.fillStyle = "#5d667d";
          x.fillRect(235, 168, 210, 10);
          x.fillRect(235, 190, 165, 10);
          x.fillRect(235, 212, 195, 10);
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const callTex = (activeIdx: number) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 288;
      const x = c.getContext("2d");
      if (x) {
        x.fillStyle = "#17181c";
        x.fillRect(0, 0, 512, 288);
        const cols = [
          "#d9a47c",
          "#f0c19d",
          "#b98560",
          "#e8b894",
          "#f0c19d",
          "#d9a47c",
        ];
        for (let i = 0; i < 6; i++) {
          const tx = 14 + (i % 3) * 166;
          const ty = 14 + ((i / 3) | 0) * 136;
          x.fillStyle = "#23252d";
          x.fillRect(tx, ty, 160, 128);
          x.fillStyle = "#454b5e";
          x.beginPath();
          x.ellipse(tx + 80, ty + 128, 48, 34, 0, Math.PI, 0);
          x.fill();
          x.fillStyle = cols[i];
          x.beginPath();
          x.arc(tx + 80, ty + 58, 26, 0, 7);
          x.fill();
          if (i === activeIdx) {
            x.strokeStyle = "#8be2b4";
            x.lineWidth = 4;
            x.strokeRect(tx, ty, 160, 128);
          }
        }
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const missionTex = (step: number) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 288;
      const x = c.getContext("2d");
      if (x) {
        x.fillStyle = "#17181c";
        x.fillRect(0, 0, 512, 288);
        x.strokeStyle = "rgba(220,227,255,.5)";
        x.lineWidth = 3;
        x.strokeRect(2, 2, 508, 284);
        x.fillStyle = "#fff";
        x.fillRect(28, 26, 190, 16);
        ["#8be2b4", "#dce3ff", "#ff9a9a"].forEach((col, k) => {
          const tx = 28 + k * 158;
          x.fillStyle = "#23252d";
          x.fillRect(tx, 80, 146, 170);
          x.fillStyle = col;
          x.fillRect(tx, 80, 146, 22);
          x.fillStyle = "#454b5e";
          for (let r = 0; r < 3; r++) {
            x.fillRect(
              tx + 12,
              122 + r * 22,
              70 + ((k * 29 + r * 37 + step * 19) % 48),
              9
            );
          }
        });
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const screenAt = (
      x: number,
      z: number,
      ry: number,
      tex: THREE.CanvasTexture
    ) => {
      const g = new THREE.Group();
      g.position.set(x, FY + 2.3, z);
      g.rotation.y = ry;
      scene.add(g);
      box(g, 4.5, 2.6, 0.12, 0x0d0e11, 0, 0, 0, { roughness: 0.4 });
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.36), mat);
      p.position.z = 0.07;
      g.add(p);
      const l = new THREE.PointLight(0x8fa8ff, 0.8, 9);
      l.position.set(0, 0, 1.5);
      g.add(l);
      return { light: l, mat };
    };

    const slideFrames = [slideTex(0), slideTex(1), slideTex(2)];
    const missionFrames = [missionTex(0), missionTex(1)];
    const callFrames = [callTex(1), callTex(4)];
    const mainScreen = screenAt(-3.9, -6.02, 0, slideFrames[0]);
    const slideLight = mainScreen.light;
    const rightBackScreen = screenAt(3.9, -6.02, 0, missionFrames[0]);
    const leftWallScreen = screenAt(-7.62, 0.4, Math.PI / 2, slideFrames[2]);
    const callWallScreen = screenAt(7.62, 0.4, -Math.PI / 2, callFrames[0]);

    // Conference table, laptops & notebooks
    box(scene, 8.2, 0.14, 2.4, 0x4a4f61, 0, 0.23, 0.4, { roughness: 0.45 });
    [-4.1, 4.1].forEach((x) =>
      cyl(scene, 1.2, 1.2, 0.14, 0x4a4f61, x, 0.23, 0.4, { roughness: 0.45 })
    );
    box(scene, 1.6, 1.3, 1.2, 0x23252d, -2.5, -0.55, 0.4);
    box(scene, 1.6, 1.3, 1.2, 0x23252d, 2.5, -0.55, 0.4);
    cyl(scene, 0.28, 0.28, 0.06, 0x23252d, 0, 0.33, 0.4);
    const hubGlow = cyl(scene, 0.2, 0.2, 0.02, 0x8fa8ff, 0, 0.37, 0.4, {
      emissive: 0x8fa8ff,
      emissiveIntensity: 0.8,
    });

    const laptop = (x: number, z: number, rot: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.3, z);
      g.rotation.y = rot;
      scene.add(g);
      box(g, 0.8, 0.04, 0.55, 0x9aa1b8, 0, 0.02, 0, {
        metalness: 0.7,
        roughness: 0.3,
      });
      const lid = box(g, 0.8, 0.5, 0.03, 0x2b2e38, 0, 0.29, -0.3);
      lid.rotation.x = -0.25;
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.4),
        new THREE.MeshBasicMaterial({ color: 0x5a6896 })
      );
      s.position.z = 0.02;
      lid.add(s);
    };
    laptop(-3.8, -0.2, Math.PI);
    laptop(1.3, -0.2, Math.PI);
    laptop(-1.3, 1.0, 0);
    laptop(3.8, 1.0, 0);

    const notebook = (x: number, z: number, rot: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0.31, z);
      g.rotation.y = rot;
      scene.add(g);
      box(g, 0.64, 0.025, 0.48, 0x2b2e38, 0, 0, 0, { roughness: 0.6 });
      box(g, 0.58, 0.02, 0.42, 0xf2f5ff, 0, 0.015, 0, { roughness: 0.85 });
      box(g, 0.015, 0.025, 0.42, 0x8f97b3, 0, 0.018, 0);
      box(g, 0.42, 0.008, 0.03, 0x9aa1b8, 0.05, 0.028, 0.12);
      const pen = cyl(g, 0.018, 0.018, 0.34, 0x8fa8ff, 0.38, 0.02, 0, {
        metalness: 0.5,
        roughness: 0.3,
      });
      pen.rotation.x = Math.PI / 2;
      pen.rotation.z = 0.15;
    };
    notebook(-1.3, -0.2, Math.PI);
    notebook(3.8, -0.2, Math.PI);
    notebook(-3.8, 1.0, 0);
    notebook(1.3, 1.0, 0);

    [
      [-2.5, 0.6],
      [0, -0.3],
      [2.6, 1.2],
      [-4.4, 0.2],
    ].forEach(([x, z]) => cyl(scene, 0.1, 0.09, 0.2, 0xfefefe, x, 0.4, z));

    // Meeting participants
    const shirts = [
      0xdfe3f0, 0x8f97b3, 0x5d667d, 0xf2f5ff, 0x454b5e, 0xdce3ff, 0x7f828d,
      0xb1b3bb,
    ];
    const skins = [0xf0c19d, 0xd9a47c, 0xb98560, 0xe8b894];
    const hairs = [0x2a1d15, 0x3b2518, 0x15110e, 0x5a3a22];

    interface ListenerRig {
      torso: THREE.Mesh;
      head: THREE.Group;
      leftArm: THREE.Group;
      rightArm: THREE.Group;
      look: number;
      hasLaptop: boolean;
    }

    const person = (
      x: number,
      z: number,
      facing: number,
      shirt: number,
      skin: number,
      hair: number,
      look: number,
      hasLaptop: boolean
    ): ListenerRig => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = facing > 0 ? 0 : Math.PI;
      scene.add(g);
      box(g, 1, 0.12, 0.9, 0x23252d, 0, -0.5, 0);
      box(g, 1, 1, 0.12, 0x23252d, 0, 0.05, -0.55);
      cyl(g, 0.07, 0.07, 0.7, 0x454b5e, 0, -0.85, 0);
      cyl(g, 0.42, 0.42, 0.06, 0x454b5e, 0, -1.15, 0);
      const torso = box(g, 0.9, 1.1, 0.45, shirt, 0, 0.3, -0.1, {
        roughness: 0.75,
      });
      const hg = new THREE.Group();
      hg.position.set(0, 1.28, -0.08);
      g.add(hg);
      sph(hg, 0.36, skin, 0, 0, 0);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.7),
        M(hair, { roughness: 0.8 })
      );
      cap.rotation.x = 0.45;
      cap.position.y = 0.03;
      hg.add(cap);
      sph(hg, 0.045, 0x131418, -0.12, 0.03, 0.33);
      sph(hg, 0.045, 0x131418, 0.12, 0.03, 0.33);
      const arms: THREE.Group[] = [];
      [-1, 1].forEach((s) => {
        const pv = new THREE.Group();
        pv.position.set(0.55 * s, 0.75, -0.1);
        g.add(pv);
        limb(pv, new V3(), new V3(-0.2 * s, -0.4, 0.95), 0.12, shirt);
        sph(pv, 0.11, skin, -0.2 * s, -0.4, 0.95);
        arms.push(pv);
      });
      return {
        torso,
        head: hg,
        leftArm: arms[0],
        rightArm: arms[1],
        look,
        hasLaptop,
      };
    };

    const listeners: ListenerRig[] = [];
    const lk = [0.5, 0.4, 0.3, 0.2];
    [-3.8, -1.3, 1.3, 3.8].forEach((px, i) => {
      listeners.push(
        person(
          px,
          -1.35,
          1,
          shirts[i],
          skins[i % 4],
          hairs[(i + 1) % 4],
          -lk[i],
          i === 0 || i === 2
        )
      );
      listeners.push(
        person(
          px,
          2.15,
          -1,
          shirts[i + 4],
          skins[(i + 2) % 4],
          hairs[i % 4],
          lk[i],
          i === 1 || i === 3
        )
      );
    });

    // Presenter
    const pr = new THREE.Group();
    pr.position.set(-6.7, 0, 3.5);
    pr.rotation.y = Math.PI / 2 + 0.5;
    scene.add(pr);
    [-0.2, 0.2].forEach((x) => {
      box(pr, 0.28, 1.2, 0.28, 0x2b2e38, x, -0.6, 0);
      box(pr, 0.34, 0.12, 0.5, 0x131418, x, -1.18, 0.1);
    });
    const prBody = box(pr, 0.95, 1.2, 0.5, 0xf2f5ff, 0, 0.6, 0, {
      roughness: 0.75,
    });
    const prHead = new THREE.Group();
    prHead.position.set(0, 1.58, 0);
    pr.add(prHead);
    sph(prHead, 0.38, skins[0], 0, 0, 0);
    const pcap = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
      M(hairs[2], { roughness: 0.8 })
    );
    pcap.rotation.x = -0.3;
    pcap.position.y = 0.04;
    prHead.add(pcap);
    sph(prHead, 0.045, 0x131418, -0.12, 0.03, 0.35);
    sph(prHead, 0.045, 0x131418, 0.12, 0.03, 0.35);
    const pa = new THREE.Group();
    pa.position.set(0.55, 1.1, 0);
    pr.add(pa);
    limb(pa, new V3(), new V3(0.9, 0.4, -0.35), 0.12, 0xf2f5ff);
    sph(pa, 0.11, skins[0], 0.9, 0.4, -0.35);
    const pb = new THREE.Group();
    pb.position.set(-0.55, 1.1, 0);
    pr.add(pb);
    limb(pb, new V3(), new V3(-0.15, -0.65, 0.25), 0.12, 0xf2f5ff);
    sph(pb, 0.11, skins[0], -0.15, -0.65, 0.25);

    // Podium
    const pod = new THREE.Group();
    pod.position.set(-6.04, 0, 3.14);
    pod.rotation.y = Math.PI / 2 + 0.5;
    scene.add(pod);
    const chrome = { metalness: 0.9, roughness: 0.2 };
    box(pod, 1, 0.06, 0.8, 0x2b2e38, 0, FY + 0.04, 0);
    [
      [-0.42, -0.32],
      [0.42, -0.32],
      [-0.42, 0.32],
      [0.42, 0.32],
    ].forEach(([x, z]) =>
      cyl(pod, 0.05, 0.05, 0.08, 0xdfe3f0, x, FY, z, chrome)
    );
    box(pod, 0.5, 1.2, 0.38, 0x2f323d, 0, FY + 0.68, 0.05);
    const podTop = new THREE.Group();
    podTop.position.set(0, FY + 1.42, 0);
    podTop.rotation.x = -0.32;
    pod.add(podTop);
    box(podTop, 1, 0.07, 0.7, 0x4a4f61, 0, 0, 0, { roughness: 0.45 });
    [0.36, -0.36].forEach((z) => {
      const r = cyl(podTop, 0.035, 0.035, 1.04, 0xdfe3f0, 0, 0.06, z, chrome);
      r.rotation.z = Math.PI / 2;
    });
    box(podTop, 0.5, 0.03, 0.36, 0x9aa1b8, 0, 0.06, 0.05, {
      metalness: 0.7,
      roughness: 0.3,
    });
    const arc = new THREE.CatmullRomCurve3([
      new V3(0, FY + 0.1, 0.42),
      new V3(0, FY + 0.55, 0.74),
      new V3(0, FY + 1.1, 0.64),
      new V3(0, FY + 1.38, 0.3),
    ]);
    const arcM = new THREE.Mesh(
      new THREE.TubeGeometry(arc, 24, 0.035, 8),
      M(0xdfe3f0, chrome)
    );
    arcM.castShadow = true;
    pod.add(arcM);

    // Plants
    const plant = (x: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, FY, z);
      scene.add(g);
      cyl(g, 0.5, 0.36, 0.7, 0x2b2e38, 0, 0.35, 0);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const l = sph(
          g,
          0.28,
          0x4f7a63,
          Math.cos(a) * 0.34,
          0.85 + (i % 2) * 0.14,
          Math.sin(a) * 0.34,
          1.25,
          0.55,
          0.85
        );
        l.rotation.y = -a;
      }
    };
    plant(-7.1, -5.3);
    plant(7.1, -5.3);
    plant(7.1, 4.2);

    // Floating particles
    const N = 60;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = 0.5 + Math.random() * 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    scene.add(
      new THREE.Points(
        pg,
        new THREE.PointsMaterial({
          size: 0.2,
          map: glowTex(),
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        })
      )
    );

    let mx = 0;
    let my = 0;
    let camZ = 9.2;

    const onMouseMove = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth - 0.5) * 0.9;
      my = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      const rect = parent.getBoundingClientRect();
      mx = ((touch.clientX - rect.left) / (rect.width || 1) - 0.5) * 1.35;
      my = ((touch.clientY - rect.top) / (rect.height || 1) - 0.5) * 0.65;
    };
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    parent.addEventListener("touchmove", onTouchMove, { passive: true });

    const onResize = () => {
      const { w, h } = getSize();
      if (w <= 0 || h <= 0) return;
      const isMob = window.innerWidth <= 820;
      cam.fov = isMob ? (window.innerWidth < 480 ? 39 : 35) : 36;
      camZ = isMob ? 8.4 : 9.2;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, cam);
    };
    window.addEventListener("resize", onResize);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(onResize)
        : null;
    ro?.observe(parent);
    onResize();

    const clock = new THREE.Clock();
    let rafId = 0;

    const frame = () => {
      const t = clock.getElapsedTime();
      pr.rotation.y = Math.PI / 2 + 0.5 + Math.sin(t * 0.65) * 0.08;
      prBody.position.y = 0.6 + Math.sin(t * 2.1) * 0.018;
      prHead.rotation.y = Math.sin(t * 0.9) * 0.34;
      prHead.rotation.x = 0.04 + Math.sin(t * 1.9) * 0.06;
      pa.rotation.z = Math.sin(t * 1.9) * 0.16 + 0.06;
      pa.rotation.y = Math.sin(t * 1.3) * 0.18;
      pa.rotation.x = Math.cos(t * 1.6) * 0.08;
      pb.rotation.x = -0.08 + Math.sin(t * 1.7 + 1.1) * 0.12;
      pb.rotation.z = Math.cos(t * 1.4) * 0.06;

      listeners.forEach((q, i) => {
        q.torso.position.y = 0.3 + Math.sin(t * 2 + i * 1.3) * 0.015;
        q.torso.rotation.x = Math.sin(t * 1.15 + i * 1.7) * 0.045;
        q.head.rotation.y = q.look + Math.sin(t * 0.85 + i * 1.9) * 0.18;
        q.head.rotation.x =
          (q.hasLaptop ? 0.14 : 0.05) +
          Math.max(0, Math.sin(t * 1.4 + i * 2.3)) * 0.12;
        if (q.hasLaptop) {
          const tp = Math.max(0, Math.sin(t * 0.9 + i * 2.1));
          q.leftArm.rotation.x = Math.sin(t * 8.5 + i) * 0.055 * tp;
          q.rightArm.rotation.x = Math.cos(t * 9.2 + i * 1.4) * 0.06 * tp;
          q.leftArm.position.y = 0.75 + Math.sin(t * 7.5 + i) * 0.014 * tp;
          q.rightArm.position.y = 0.75 + Math.cos(t * 8.1 + i) * 0.014 * tp;
        } else {
          q.rightArm.rotation.y = Math.sin(t * 2.4 + i) * 0.09;
          q.rightArm.rotation.x = Math.cos(t * 2.1 + i) * 0.05;
          q.leftArm.position.y = 0.75 + Math.sin(t * 1.8 + i) * 0.012;
        }
      });

      const slideIdx = ((t / 4) | 0) % slideFrames.length;
      if (mainScreen.mat.map !== slideFrames[slideIdx]) {
        mainScreen.mat.map = slideFrames[slideIdx];
        mainScreen.mat.needsUpdate = true;
      }
      const leftIdx = ((t / 4 + 1) | 0) % slideFrames.length;
      if (leftWallScreen.mat.map !== slideFrames[leftIdx]) {
        leftWallScreen.mat.map = slideFrames[leftIdx];
        leftWallScreen.mat.needsUpdate = true;
      }
      const misIdx = ((t / 5.5) | 0) % missionFrames.length;
      if (rightBackScreen.mat.map !== missionFrames[misIdx]) {
        rightBackScreen.mat.map = missionFrames[misIdx];
        rightBackScreen.mat.needsUpdate = true;
      }
      const callIdx = ((t / 3.2) | 0) % callFrames.length;
      if (callWallScreen.mat.map !== callFrames[callIdx]) {
        callWallScreen.mat.map = callFrames[callIdx];
        callWallScreen.mat.needsUpdate = true;
      }

      (hubGlow.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.75 + Math.sin(t * 2.5) * 0.25;
      slideLight.intensity = 0.8 + Math.sin(t * 2) * 0.1;

      const pp = pg.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let y = pp.getY(i) + 0.004;
        if (y > 6) y = 0.5;
        pp.setXYZ(
          i,
          pp.getX(i) + Math.sin(t * 0.7 + i) * 0.0025,
          y,
          pp.getZ(i)
        );
      }
      pp.needsUpdate = true;

      const isMob = window.innerWidth <= 820;
      const panelCamX = isMob ? (isRegisterRef.current ? 0.72 : -0.48) : 0;
      cam.position.x += (mx + panelCamX - cam.position.x) * 0.05;
      cam.position.y += (CY + my - cam.position.y) * 0.05;
      cam.position.z += (camZ - cam.position.z) * 0.05;
      cam.lookAt(0, isMob ? -0.08 : -0.2, -0.9);
      renderer.render(scene, cam);
    };

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      if (!pausedRef.current) {
        frame();
      }
    };

    if (still) {
      frame();
    } else {
      loop();
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      parent.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="office-canvas" />;
}
