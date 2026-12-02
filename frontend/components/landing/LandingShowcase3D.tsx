"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

function createMaterial(
  color: number,
  options?: THREE.MeshStandardMaterialParameters
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    ...options,
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  options?: THREE.MeshStandardMaterialParameters
) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    createMaterial(color, options)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  color: number,
  x: number,
  y: number,
  z: number,
  options?: THREE.MeshStandardMaterialParameters
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, 20),
    createMaterial(color, options)
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSph(
  parent: THREE.Object3D,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 14),
    createMaterial(color)
  );
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function addLimb(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  color: number
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, dir.length(), 10),
    createMaterial(color)
  );
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  mesh.castShadow = true;
  parent.add(mesh);
}

function makeTileTex(rx: number, ry: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1b1d24";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(255,255,255,.07)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addPlant(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale = 1
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);
  addCyl(g, 0.42, 0.3, 0.62, 0x2b2e38, 0, 0.31, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = addSph(
      g,
      0.24,
      0x4f7a63,
      Math.cos(a) * 0.28,
      0.74 + (i % 2) * 0.12,
      Math.sin(a) * 0.28,
      1.25,
      0.55,
      0.85
    );
    leaf.rotation.y = -a;
  }
}

function addLaptop(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rot = 0
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  addBox(g, 0.82, 0.04, 0.56, 0x9aa1b8, 0, 0.02, 0, {
    metalness: 0.7,
    roughness: 0.3,
  });
  const lid = addBox(g, 0.82, 0.52, 0.03, 0x2b2e38, 0, 0.28, -0.3);
  lid.rotation.x = -0.24;
  const scr = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x6c7eb8 })
  );
  scr.position.z = 0.02;
  lid.add(scr);
}

function addMug(parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  addCyl(g, 0.1, 0.088, 0.2, 0xf2f5ff, 0, 0.1, 0, { roughness: 0.35 });
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.018, 8, 16),
    createMaterial(0xe3e7f2, { roughness: 0.35 })
  );
  handle.position.set(0.1, 0.1, 0);
  g.add(handle);
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
        m.dispose();
      });
    }
  });
}

export function FaqHelpDesk3D() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131418);
    scene.fog = new THREE.Fog(0x131418, 10, 22);

    const w0 = wrap.clientWidth || 360;
    const h0 = wrap.clientHeight || 260;
    const cam = new THREE.PerspectiveCamera(32, w0 / h0, 0.1, 40);
    cam.position.set(3.2, 3.35, 5.25);
    cam.lookAt(0, 0.55, -0.15);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w0, h0, false);
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene.add(new THREE.AmbientLight(0xb2bce0, 0.72));
    const keyLight = new THREE.DirectionalLight(0xf6f8ff, 1.05);
    keyLight.position.set(4.5, 8.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    Object.assign(keyLight.shadow.camera, {
      near: 1,
      far: 20,
      left: -5,
      right: 5,
      top: 5,
      bottom: -5,
    });
    keyLight.shadow.bias = -0.0008;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8fa8ff, 0.42);
    rimLight.position.set(-5, 5, -4);
    scene.add(rimLight);

    const FY = -0.9;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 14),
      new THREE.MeshStandardMaterial({
        map: makeTileTex(10, 9),
        roughness: 0.72,
        metalness: 0.1,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FY;
    floor.receiveShadow = true;
    scene.add(floor);

    addBox(scene, 12, 4.4, 0.25, 0x1c1e26, 0, FY + 2.2, -2.1);
    addBox(scene, 0.25, 4.4, 10, 0x181a22, -2.75, FY + 2.2, 0.5);
    addBox(scene, 11.6, 0.06, 0.05, 0x8fa8ff, 0, FY + 0.28, -1.95, {
      emissive: 0x8fa8ff,
      emissiveIntensity: 0.55,
    });
    for (let i = 0; i < 12; i++) {
      addBox(scene, 0.09, 3.1, 0.07, 0x4a3a2e, -2.45 + i * 0.2, FY + 1.65, -1.94, {
        roughness: 0.75,
      });
    }

    const chatC = document.createElement("canvas");
    chatC.width = 512;
    chatC.height = 288;
    const cx = chatC.getContext("2d");
    if (cx) {
      cx.fillStyle = "#13151c";
      cx.fillRect(0, 0, 512, 288);
      cx.strokeStyle = "rgba(143,168,255,.45)";
      cx.lineWidth = 4;
      cx.strokeRect(4, 4, 504, 280);
      cx.fillStyle = "#ffffff";
      cx.fillRect(28, 28, 165, 16);
      cx.fillStyle = "#232735";
      cx.fillRect(28, 70, 290, 62);
      cx.fillStyle = "#aeb5c9";
      cx.fillRect(46, 90, 220, 10);
      cx.fillRect(46, 108, 160, 10);
      cx.fillStyle = "#1d2c28";
      cx.fillRect(178, 152, 304, 72);
      cx.fillStyle = "#8be2b4";
      cx.fillRect(178, 152, 8, 72);
      cx.fillStyle = "#eef6f2";
      cx.fillRect(202, 174, 240, 10);
      cx.fillRect(202, 194, 190, 10);
    }
    const chatTex = new THREE.CanvasTexture(chatC);
    chatTex.colorSpace = THREE.SRGBColorSpace;

    const wallMon = new THREE.Group();
    wallMon.position.set(1.05, 1.15, -1.92);
    scene.add(wallMon);
    addBox(wallMon, 2.75, 1.58, 0.1, 0x0d0e12, 0, 0, 0, { roughness: 0.35 });
    const monFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 1.4),
      new THREE.MeshBasicMaterial({ map: chatTex })
    );
    monFace.position.z = 0.06;
    wallMon.add(monFace);

    const deskY = 0.16;
    addBox(scene, 3.1, 0.11, 1.45, 0x454b5e, 0.05, deskY, 0.2, {
      roughness: 0.45,
    });
    [
      [-1.32, -0.38],
      [1.42, -0.38],
      [-1.32, 0.78],
      [1.42, 0.78],
    ].forEach(([lx, lz]) => {
      addCyl(scene, 0.045, 0.045, deskY - FY, 0x9aa1b8, lx, (deskY + FY) / 2, lz, {
        metalness: 0.75,
        roughness: 0.3,
      });
    });

    addLaptop(scene, 0.05, deskY + 0.055, 0.18, Math.PI);
    addMug(scene, -0.92, deskY + 0.055, 0.38);
    addBox(scene, 0.56, 0.025, 0.42, 0x262a36, 0.92, deskY + 0.07, 0.35);
    addBox(scene, 0.5, 0.02, 0.36, 0xf2f5ff, 0.92, deskY + 0.085, 0.35);
    addPlant(scene, -2.05, FY, -1.35, 1.05);

    const agent = new THREE.Group();
    agent.position.set(0.05, 0.12, -0.82);
    scene.add(agent);

    addBox(agent, 0.96, 0.11, 0.86, 0x23252d, 0, -0.46, 0);
    addBox(agent, 0.96, 1.02, 0.12, 0x23252d, 0, 0.08, -0.46);
    addCyl(agent, 0.07, 0.07, 0.56, 0x454b5e, 0, -0.74, 0);
    addCyl(agent, 0.4, 0.4, 0.06, 0x454b5e, 0, -0.99, 0);

    const torso = addBox(agent, 0.86, 0.98, 0.44, 0x3a86ff, 0, 0.28, -0.05, {
      roughness: 0.72,
    });
    addBox(torso, 0.34, 0.22, 0.46, 0xf2f5ff, 0, 0.35, 0.01);
    addBox(torso, 0.16, 0.22, 0.04, 0xf5f6f9, 0, -0.04, 0.24);

    const headG = new THREE.Group();
    headG.position.set(0, 1.18, -0.03);
    agent.add(headG);
    addSph(headG, 0.4, 0xf1c7a5, 0, 0, 0);
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.425, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.68),
      createMaterial(0x2b1d16, { roughness: 0.82 })
    );
    hairTop.rotation.x = -0.22;
    hairTop.position.y = 0.04;
    headG.add(hairTop);
    addBox(headG, 0.84, 0.46, 0.34, 0x2b1d16, 0, -0.14, -0.18, {
      roughness: 0.82,
    });
    addSph(headG, 0.048, 0x131418, -0.13, 0.02, 0.36);
    addSph(headG, 0.048, 0x131418, 0.13, 0.02, 0.36);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.038, 10, 24, Math.PI),
      createMaterial(0xdfe3f0, { metalness: 0.55, roughness: 0.3 })
    );
    band.position.y = 0.04;
    headG.add(band);
    addCyl(headG, 0.11, 0.11, 0.09, 0xdfe3f0, -0.44, 0.02, 0, {
      metalness: 0.5,
      roughness: 0.35,
    }).rotation.z = Math.PI / 2;
    addCyl(headG, 0.11, 0.11, 0.09, 0xdfe3f0, 0.44, 0.02, 0, {
      metalness: 0.5,
      roughness: 0.35,
    }).rotation.z = Math.PI / 2;
    addLimb(
      headG,
      new THREE.Vector3(0.44, -0.02, 0.05),
      new THREE.Vector3(0.14, -0.15, 0.42),
      0.018,
      0xdfe3f0
    );

    const armL = new THREE.Group();
    armL.position.set(-0.5, 0.64, -0.05);
    agent.add(armL);
    addLimb(
      armL,
      new THREE.Vector3(),
      new THREE.Vector3(0.18, -0.44, 0.78),
      0.11,
      0x3a86ff
    );
    addSph(armL, 0.1, 0xf1c7a5, 0.18, -0.44, 0.78);

    const armR = new THREE.Group();
    armR.position.set(0.5, 0.64, -0.05);
    agent.add(armR);
    addLimb(
      armR,
      new THREE.Vector3(),
      new THREE.Vector3(-0.18, -0.44, 0.78),
      0.11,
      0x3a86ff
    );
    addSph(armR, 0.1, 0xf1c7a5, -0.18, -0.44, 0.78);

    let visible = false;
    let rafId = 0;
    let lastDraw = 0;
    const clock = new THREE.Clock();

    const renderFaq = () => {
      const t = clock.getElapsedTime();
      torso.position.y = 0.28 + Math.sin(t * 2.1) * 0.015;
      headG.rotation.y = Math.sin(t * 0.75) * 0.22;
      headG.rotation.x = 0.08 + Math.sin(t * 1.4) * 0.05;
      armL.rotation.x = Math.sin(t * 7.5) * 0.04;
      armR.rotation.x = Math.cos(t * 8.1) * 0.04;
      renderer.render(scene, cam);
    };

    const tick = (now = 0) => {
      if (!visible) return;
      if (now - lastDraw >= 33) {
        lastDraw = now;
        renderFaq();
      }
      rafId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderFaq();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(wrap);
    onResize();

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        cancelAnimationFrame(rafId);
        if (visible && !reducedMotion) tick();
        else if (visible) renderFaq();
      },
      { threshold: 0.05 }
    );
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      disposeScene(scene);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="nl-faq-stage-3d" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="nl-stage-3d-vignette" />
    </div>
  );
}

export function CtaMeetingRoom3D() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x131418);
    scene.fog = new THREE.Fog(0x131418, 16, 36);

    const w0 = wrap.clientWidth || 510;
    const h0 = wrap.clientHeight || 340;
    const cam = new THREE.PerspectiveCamera(35, w0 / h0, 0.1, 55);
    cam.position.set(1.4, 7.2, 8.6);
    cam.lookAt(-0.4, -0.1, -0.7);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w0, h0, false);
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene.add(new THREE.AmbientLight(0xaab4d8, 0.66));
    const sun = new THREE.DirectionalLight(0xf2f5ff, 0.98);
    sun.position.set(5, 13, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, {
      near: 2,
      far: 30,
      left: -10,
      right: 10,
      top: 8,
      bottom: -8,
    });
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x8fa8ff, 0.34);
    rim.position.set(-7, 7, -5);
    scene.add(rim);

    const FY = -1.2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 24),
      new THREE.MeshStandardMaterial({
        map: makeTileTex(18, 12),
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FY;
    floor.receiveShadow = true;
    scene.add(floor);

    addBox(scene, 28, 4.8, 0.35, 0x1d1f27, 0, FY + 2.4, -5.2);
    addBox(scene, 0.35, 3.6, 12, 0x1a1c24, -6.8, FY + 1.8, -0.2);
    addBox(scene, 24, 0.08, 0.05, 0x8fa8ff, 0, FY + 0.34, -4.98, {
      emissive: 0x8fa8ff,
      emissiveIntensity: 0.65,
    });
    for (let i = 0; i < 48; i++) {
      addBox(scene, 0.1, 3.2, 0.08, 0x4a3a2e, -6.2 + i * 0.24, FY + 1.7, -4.98, {
        roughness: 0.72,
      });
    }

    const makeSlideTex = (mode: number) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 288;
      const x = c.getContext("2d");
      if (x) {
        x.fillStyle = "#15171e";
        x.fillRect(0, 0, 512, 288);
        x.strokeStyle = "rgba(220,227,255,.45)";
        x.lineWidth = 3;
        x.strokeRect(2, 2, 508, 284);
        x.fillStyle = "#ffffff";
        x.fillRect(28, 26, 180, 16);
        if (mode === 0) {
          for (let i = 0; i < 6; i++) {
            const bh = 50 + ((i * 37) % 105);
            x.fillStyle = i === 3 ? "#fefefe" : "#8f97b3";
            x.fillRect(36 + i * 44, 256 - bh, 26, bh);
          }
          x.strokeStyle = "#8be2b4";
          x.lineWidth = 5;
          x.beginPath();
          x.moveTo(320, 210);
          x.lineTo(360, 170);
          x.lineTo(400, 182);
          x.lineTo(445, 118);
          x.lineTo(482, 92);
          x.stroke();
        } else {
          ["#8be2b4", "#dce3ff", "#e9a825"].forEach((col, k) => {
            const bx = 28 + k * 158;
            x.fillStyle = "#222530";
            x.fillRect(bx, 74, 144, 180);
            x.fillStyle = col;
            x.fillRect(bx, 74, 144, 18);
            x.fillStyle = "#626a82";
            x.fillRect(bx + 14, 114, 108, 10);
            x.fillRect(bx + 14, 138, 86, 10);
            x.fillRect(bx + 14, 162, 100, 10);
          });
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const sFrames = [makeSlideTex(0), makeSlideTex(1)];
    const screenGroup = new THREE.Group();
    screenGroup.position.set(-1.6, FY + 2.35, -4.92);
    scene.add(screenGroup);
    addBox(screenGroup, 4.6, 2.6, 0.12, 0x0d0e11, 0, 0, 0, { roughness: 0.4 });
    const screenMat = new THREE.MeshBasicMaterial({ map: sFrames[0] });
    const screenPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 2.36),
      screenMat
    );
    screenPlane.position.z = 0.07;
    screenGroup.add(screenPlane);

    const sideScreenGroup = new THREE.Group();
    sideScreenGroup.position.set(3.4, FY + 2.35, -4.92);
    scene.add(sideScreenGroup);
    addBox(sideScreenGroup, 3.8, 2.3, 0.12, 0x0d0e11, 0, 0, 0, {
      roughness: 0.4,
    });
    const sidePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.52, 2.08),
      new THREE.MeshBasicMaterial({ map: sFrames[1] })
    );
    sidePlane.position.z = 0.07;
    sideScreenGroup.add(sidePlane);

    addBox(scene, 9.6, 0.04, 4.4, 0x22242c, 0.2, FY + 0.02, 0.4);
    addBox(scene, 6.2, 0.14, 2.2, 0x4a4f61, 0.4, 0.23, 0.4, {
      roughness: 0.45,
    });
    [-2.7, 3.5].forEach((tx) =>
      addCyl(scene, 1.1, 1.1, 0.14, 0x4a4f61, tx, 0.23, 0.4, {
        roughness: 0.45,
      })
    );
    addBox(scene, 1.4, 1.3, 1.0, 0x23252d, -1.2, -0.55, 0.4);
    addBox(scene, 1.4, 1.3, 1.0, 0x23252d, 2.0, -0.55, 0.4);
    addCyl(scene, 0.26, 0.26, 0.06, 0x23252d, 0.4, 0.33, 0.4);
    const hub = addCyl(scene, 0.18, 0.18, 0.02, 0x8fa8ff, 0.4, 0.37, 0.4, {
      emissive: 0x8fa8ff,
      emissiveIntensity: 0.75,
    });

    addLaptop(scene, -1.3, 0.3, -0.15, Math.PI);
    addLaptop(scene, 2.1, 0.3, -0.15, Math.PI);
    addLaptop(scene, 0.4, 0.3, 0.95, 0);
    addMug(scene, 0.5, 0.3, -0.2);
    addMug(scene, -2.0, 0.3, 0.85);

    const makeSeatedAgent = (
      x: number,
      z: number,
      facing: number,
      shirt: number,
      skin: number,
      hair: number,
      hasLaptop: boolean
    ) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = facing > 0 ? 0 : Math.PI;
      scene.add(g);
      addBox(g, 0.96, 0.12, 0.86, 0x23252d, 0, -0.5, 0);
      addBox(g, 0.96, 0.96, 0.12, 0x23252d, 0, 0.04, -0.52);
      addCyl(g, 0.07, 0.07, 0.7, 0x454b5e, 0, -0.85, 0);
      addCyl(g, 0.4, 0.4, 0.06, 0x454b5e, 0, -1.15, 0);
      const torso = addBox(g, 0.88, 1.06, 0.44, shirt, 0, 0.3, -0.1, {
        roughness: 0.75,
      });
      const hg = new THREE.Group();
      hg.position.set(0, 1.24, -0.08);
      g.add(hg);
      addSph(hg, 0.36, skin, 0, 0, 0);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.7),
        createMaterial(hair, { roughness: 0.8 })
      );
      cap.rotation.x = 0.42;
      cap.position.y = 0.03;
      hg.add(cap);
      addSph(hg, 0.045, 0x131418, -0.12, 0.03, 0.33);
      addSph(hg, 0.045, 0x131418, 0.12, 0.03, 0.33);
      const arms: THREE.Group[] = [];
      [-1, 1].forEach((s) => {
        const pv = new THREE.Group();
        pv.position.set(0.52 * s, 0.72, -0.1);
        g.add(pv);
        addLimb(
          pv,
          new THREE.Vector3(),
          new THREE.Vector3(-0.18 * s, -0.38, 0.9),
          0.11,
          shirt
        );
        addSph(pv, 0.1, skin, -0.18 * s, -0.38, 0.9);
        arms.push(pv);
      });
      return {
        torso,
        head: hg,
        leftArm: arms[0]!,
        rightArm: arms[1]!,
        hasLaptop,
      };
    };

    const team = [
      makeSeatedAgent(-1.3, -1.25, 1, 0xe9a825, 0xf0c09c, 0x3b241d, true),
      makeSeatedAgent(2.1, -1.25, 1, 0x2a9d8f, 0xf1c7a5, 0x2b1d16, true),
      makeSeatedAgent(0.4, 2.05, -1, 0xe4572e, 0xc68863, 0x15110e, true),
      makeSeatedAgent(2.9, 2.05, -1, 0x8f97b3, 0xd9a47c, 0x1f1930, false),
    ];

    const pr = new THREE.Group();
    pr.position.set(-4.9, 0, -1.9);
    pr.rotation.y = Math.PI / 4;
    scene.add(pr);
    [-0.2, 0.2].forEach((lx) => {
      addBox(pr, 0.26, 1.15, 0.26, 0x2b2e38, lx, -0.6, 0);
      addBox(pr, 0.32, 0.12, 0.46, 0x131418, lx, -1.16, 0.08);
    });
    const prBody = addBox(pr, 0.92, 1.15, 0.48, 0x1f2430, 0, 0.56, 0, {
      roughness: 0.72,
    });
    addBox(prBody, 0.32, 0.32, 0.5, 0xf2f5ff, 0, 0.38, 0.01);
    addBox(prBody, 0.11, 0.38, 0.52, 0x10b981, 0, 0.18, 0.02);
    const prHead = new THREE.Group();
    prHead.position.set(0, 1.52, 0);
    pr.add(prHead);
    addSph(prHead, 0.38, 0xe8b896, 0, 0, 0);
    const pcap = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      createMaterial(0x23192d, { roughness: 0.8 })
    );
    pcap.rotation.x = -0.28;
    pcap.position.y = 0.04;
    prHead.add(pcap);
    addSph(prHead, 0.045, 0x131418, -0.12, 0.03, 0.35);
    addSph(prHead, 0.045, 0x131418, 0.12, 0.03, 0.35);

    const prArmR = new THREE.Group();
    prArmR.position.set(0.52, 1.04, 0);
    pr.add(prArmR);
    addLimb(
      prArmR,
      new THREE.Vector3(),
      new THREE.Vector3(0.82, 0.35, -0.25),
      0.11,
      0x1f2430
    );
    addSph(prArmR, 0.1, 0xe8b896, 0.82, 0.35, -0.25);

    const prArmL = new THREE.Group();
    prArmL.position.set(-0.52, 1.04, 0);
    pr.add(prArmL);
    addLimb(
      prArmL,
      new THREE.Vector3(),
      new THREE.Vector3(-0.15, -0.64, 0.24),
      0.11,
      0x1f2430
    );
    addSph(prArmL, 0.1, 0xe8b896, -0.15, -0.64, 0.24);

    addPlant(scene, -5.8, FY, -4.3, 1.15);
    addPlant(scene, 5.7, FY, -4.3, 1.15);

    let visible = false;
    let rafId = 0;
    let mx = 0;
    let my = 0;

    const onMouseMove = (e: MouseEvent) => {
      const r = wrap.getBoundingClientRect();
      mx = ((e.clientX - r.left) / (r.width || 1) - 0.5) * 1.1;
      my = ((e.clientY - r.top) / (r.height || 1) - 0.5) * 0.5;
    };
    wrap.addEventListener("mousemove", onMouseMove);

    const hubMat = hub.material as THREE.MeshStandardMaterial;
    const clock = new THREE.Clock();

    const renderCta = () => {
      const t = clock.getElapsedTime();
      prBody.position.y = 0.56 + Math.sin(t * 2) * 0.018;
      prHead.rotation.y = Math.sin(t * 0.85) * 0.28;
      prArmR.rotation.z = Math.sin(t * 1.8) * 0.15 + 0.06;
      prArmL.rotation.x = -0.08 + Math.sin(t * 1.7 + 1.1) * 0.1;
      prArmL.rotation.z = Math.cos(t * 1.4) * 0.05;
      team.forEach((p, i) => {
        p.torso.position.y = 0.3 + Math.sin(t * 2 + i * 1.2) * 0.014;
        p.head.rotation.y = Math.sin(t * 0.8 + i * 1.6) * 0.2;
        if (p.hasLaptop) {
          p.leftArm.rotation.x = Math.sin(t * 8 + i) * 0.04;
          p.rightArm.rotation.x = Math.cos(t * 8.6 + i) * 0.04;
        }
      });
      const sIdx = ((t / 4.2) | 0) % sFrames.length;
      if (screenMat.map !== sFrames[sIdx]) {
        screenMat.map = sFrames[sIdx]!;
        screenMat.needsUpdate = true;
      }
      hubMat.emissiveIntensity = 0.72 + Math.sin(t * 2.4) * 0.2;
      cam.position.x += (1.4 + mx - cam.position.x) * 0.05;
      cam.position.y += (7.2 + my - cam.position.y) * 0.05;
      cam.lookAt(-0.4, -0.1, -0.7);
      renderer.render(scene, cam);
    };

    let lastDraw = 0;
    const tick = (now = 0) => {
      if (!visible) return;
      if (now - lastDraw >= 33) {
        lastDraw = now;
        renderCta();
      }
      rafId = requestAnimationFrame(tick);
    };

    const onResize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (!w || !h) return;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderCta();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(wrap);
    onResize();

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        cancelAnimationFrame(rafId);
        if (visible && !reducedMotion) tick();
        else if (visible) renderCta();
      },
      { threshold: 0.05 }
    );
    io.observe(wrap);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      wrap.removeEventListener("mousemove", onMouseMove);
      sFrames.forEach((f) => f.dispose());
      disposeScene(scene);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="nl-cta-stage-3d" ref={wrapRef} aria-hidden="true">
      <canvas ref={canvasRef} />
      <div className="nl-stage-3d-vignette" />
    </div>
  );
}
