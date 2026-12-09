import {
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from "three";
import {
  buildChibiCharacter,
  KATALOG_TAMPILAN,
  type PeranKatalog,
} from "@/components/office/character";
import {
  applyPemimpinSeatedPose,
  applyPemimpinThroneRig,
  applyWaitingSeatedRig,
} from "@/components/office/pemimpinThrone";

const thumbCache = new Map<string, string>();
const STORAGE_KEY = "nova_agent_3d_thumbs_v4";

export interface AgentThumbTarget {
  id: string;
  inactive?: boolean;
}

function thumbKey(id: string, inactive = false): string {
  return `${id}:${inactive ? "off" : "on"}`;
}
let batchPromise: Promise<void> | null = null;
let storageHydrated = false;
let webglFailed = false;

function hydrateFromSessionStorage() {
  if (storageHydrated || typeof window === "undefined") return;
  storageHydrated = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.startsWith("data:image/")) {
        thumbCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function saveToSessionStorage() {
  if (typeof window === "undefined") return;
  try {
    const obj: Record<string, string> = {};
    for (const [k, v] of thumbCache.entries()) {
      obj[k] = v;
    }
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

function isPeranKatalog(id: string): id is PeranKatalog {
  return id in KATALOG_TAMPILAN;
}

/**
 * Render all 9 catalog agent 3D chibi snapshots once using a single
 * temporary offscreen WebGLRenderer, then immediately dispose the context
 * so Katalog Agent has zero persistent WebGL overhead and zero lag.
 */
export function ensureAgent3DThumbs(
  targets: Array<string | AgentThumbTarget>
): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  hydrateFromSessionStorage();

  const normalized = targets.map((t) =>
    typeof t === "string"
      ? { id: t, inactive: false }
      : { id: t.id, inactive: Boolean(t.inactive) }
  );

  const seen = new Set<string>();
  const missing = normalized.filter((t) => {
    if (!isPeranKatalog(t.id)) return false;
    const key = thumbKey(t.id, t.inactive);
    if (seen.has(key) || thumbCache.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (missing.length === 0) return Promise.resolve();
  if (webglFailed) return Promise.resolve();
  if (batchPromise) return batchPromise;

  batchPromise = new Promise<void>((resolve) => {
    const run = () => {
      try {
        const size = 384;
        const renderer = new WebGLRenderer({
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "low-power",
        });
        renderer.setSize(size, size, false);
        renderer.setPixelRatio(1);
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        const scene = new Scene();
        const camera = new PerspectiveCamera(32, 1, 0.1, 20);
        camera.position.set(0, 1.06, 3.0);
        camera.lookAt(0, 0.88, 0);

        const hemi = new HemisphereLight(0xffffff, 0x2b3048, 1.35);
        scene.add(hemi);

        const keyLight = new DirectionalLight(0xfff8ee, 1.45);
        keyLight.position.set(2.2, 3.6, 3.2);
        scene.add(keyLight);

        const rimLight = new DirectionalLight(0x9bb8ff, 0.65);
        rimLight.position.set(-2.5, 2.2, -2.0);
        scene.add(rimLight);

        const ambient = new AmbientLight(0xffffff, 0.35);
        scene.add(ambient);

        missing.forEach((target, idx) => {
          if (!isPeranKatalog(target.id)) return;
          const preset = KATALOG_TAMPILAN[target.id];
          const disposables: Array<{ dispose(): void }> = [];
          const track = <T extends { dispose(): void }>(item: T): T => {
            disposables.push(item);
            return item;
          };

          const rig = buildChibiCharacter({
            key: target.id,
            index: idx,
            shirtColor: preset.warna,
            tampilan: preset.tampilan,
            track,
          });

          if (target.inactive) {
            // Pose menunggu giliran: duduk di kursi tunggu, kaki bersilang, tangan tertangkup di depan dagu
            applyWaitingSeatedRig(rig, preset.warna, track);
            rig.root.rotation.y = Math.PI - 0.12;

            camera.position.set(0, 1.08, 3.35);
            camera.lookAt(0, 0.88, 0);
          } else if (target.id === "pemimpin") {
            // Bima duduk santai di Singgasana Eksekutif
            applyPemimpinThroneRig(rig, preset.warna, track);
            applyPemimpinSeatedPose(rig, 0, 0);
            rig.root.rotation.y = Math.PI - 0.24;

            camera.position.set(0, 1.18, 3.72);
            camera.lookAt(0, 0.94, 0);
          } else {
            // -Z is character front in character.ts; rotate PI so it faces +Z camera
            rig.root.rotation.y = Math.PI - 0.28;
            rig.armL.rotation.z = 0.08;
            rig.armR.rotation.z = -0.08;
            rig.head.rotation.y = 0.08;

            camera.position.set(0, 1.06, 3.0);
            camera.lookAt(0, 0.88, 0);
          }

          scene.add(rig.root);
          renderer.render(scene, camera);
          thumbCache.set(
            thumbKey(target.id, target.inactive),
            renderer.domElement.toDataURL("image/png")
          );
          scene.remove(rig.root);

          for (const item of disposables) {
            item.dispose();
          }
        });

        renderer.dispose();
        saveToSessionStorage();
      } catch {
        webglFailed = true;
      } finally {
        batchPromise = null;
        resolve();
      }
    };

    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(run);
    } else {
      setTimeout(run, 0);
    }
  });

  return batchPromise;
}

export function getCachedAgent3DThumb(
  agentId: string,
  inactive = false
): string | null {
  hydrateFromSessionStorage();
  return thumbCache.get(thumbKey(agentId, inactive)) ?? null;
}

export function isAgent3DUnavailable(): boolean {
  return webglFailed;
}
