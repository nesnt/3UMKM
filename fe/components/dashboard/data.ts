import type {
  ProjectItem,
  RangeDataset,
  RangeKey,
  SectionInfo,
  SectionSlug,
} from "./types";

export const INITIAL_PROJECTS: ProjectItem[] = [
  {
    id: "prj-1",
    name: "nova-web-core",
    domain: "nova.app",
    env: "Production",
    region: "sin-01",
    status: "live",
    branch: "main",
    commit: "a84f21c",
    duration: 31,
    requests: 48210,
    updatedMins: 14,
    logs: "[16:32:04] Cloning repository nova/web-core@a84f21c\n[16:32:12] Installed 418 packages in 7.8s\n[16:32:26] Built 42 static routes + 6 edge functions\n[16:32:35] Deployed cleanly to sin-01, fra-02, iad-01",
  },
  {
    id: "prj-2",
    name: "nova-edge-gateway",
    domain: "api.nova.app",
    env: "Production",
    region: "iad-01",
    status: "live",
    branch: "main",
    commit: "c19e08a",
    duration: 24,
    requests: 129400,
    updatedMins: 42,
    logs: "[16:04:11] Compiling Rust edge router (release)\n[16:04:28] Passed 114 integration checks\n[16:04:35] Promoted traffic 100% with 0 dropped requests",
  },
  {
    id: "prj-3",
    name: "nova-design-studio",
    domain: "studio.nova.app",
    env: "Preview",
    region: "sin-01",
    status: "building",
    branch: "feat/glass-tokens",
    commit: "e73b94d",
    duration: 46,
    requests: 6410,
    updatedMins: 3,
    logs: "[16:45:10] Triggered by push from @raka\n[16:45:19] Running Vite production bundle…\n[16:45:41] Optimizing SVG shaders and CSS custom tokens…",
  },
  {
    id: "prj-4",
    name: "nova-docs-portal",
    domain: "docs.nova.app",
    env: "Production",
    region: "fra-02",
    status: "live",
    branch: "main",
    commit: "91d3a4b",
    duration: 19,
    requests: 21850,
    updatedMins: 115,
    logs: "[14:50:02] Indexing 184 MDX reference pages\n[14:50:15] Generated search index (312 KB gzip)\n[14:50:21] Edge cache invalidated globally",
  },
  {
    id: "prj-5",
    name: "nova-billing-worker",
    domain: "billing.nova.app",
    env: "Staging",
    region: "iad-01",
    status: "failed",
    branch: "fix/webhook-retry",
    commit: "4b2f60e",
    duration: 54,
    requests: 1920,
    updatedMins: 67,
    logs: "[15:39:01] Running test suite (billing-webhooks)\n[15:39:48] FAIL test/invoice-retry.spec.ts: timeout waiting for mock signature\n[15:39:55] Build exited with status 1 (previous live deployment retained)",
  },
  {
    id: "prj-6",
    name: "nova-analytics-ingest",
    domain: "telemetry.nova.app",
    env: "Production",
    region: "fra-02",
    status: "live",
    branch: "main",
    commit: "7f01c2d",
    duration: 39,
    requests: 94320,
    updatedMins: 210,
    logs: "[13:14:20] Building ClickHouse batch consumer\n[13:14:51] Zero-downtime rolling restart completed\n[13:14:59] Verified p95 ingestion latency at 18ms",
  },
  {
    id: "prj-7",
    name: "nova-auth-service",
    domain: "auth.nova.app",
    env: "Production",
    region: "sin-01",
    status: "live",
    branch: "main",
    commit: "3a88e5f",
    duration: 34,
    requests: 63700,
    updatedMins: 320,
    logs: "[11:25:00] Rotating OIDC signing keys check: OK\n[11:25:29] Health probe 200 OK across 3 regions\n[11:25:34] Deployment active",
  },
  {
    id: "prj-8",
    name: "nova-sandbox-runner",
    domain: "sandbox.nova.app",
    env: "Preview",
    region: "iad-01",
    status: "paused",
    branch: "exp/wasm-workers",
    commit: "6c40b1a",
    duration: 42,
    requests: 840,
    updatedMins: 540,
    logs: "[07:45:12] Container pool scaled down by admin\n[07:45:15] Preview URL paused to conserve build minutes",
  },
];

export const RANGE_DATASETS: Record<RangeKey, RangeDataset> = {
  "7d": {
    caption: "Daily releases over 7 days (zero baseline)",
    deploys: 36,
    deploysDelta: "+5 vs prior 7d",
    successRate: "97.2%",
    failedLabel: "1 failed build",
    duration: "35s",
    durationDelta: "−4s faster",
    alloc: [56, 26, 12, 6],
    labels: [
      "Nov 22",
      "Nov 23",
      "Nov 24",
      "Nov 25",
      "Nov 26",
      "Nov 27",
      "Nov 28",
    ],
    deployments: [4, 6, 3, 7, 5, 6, 5],
    requests: [312, 345, 298, 389, 364, 402, 366],
  },
  "30d": {
    caption: "Daily releases over 30 days (zero baseline)",
    deploys: 142,
    deploysDelta: "+18 vs prior 30d",
    successRate: "98.6%",
    failedLabel: "2 failed builds",
    duration: "38s",
    durationDelta: "−6s faster",
    alloc: [52, 28, 14, 6],
    labels: [
      "Oct 30",
      "Nov 03",
      "Nov 07",
      "Nov 11",
      "Nov 15",
      "Nov 19",
      "Nov 23",
      "Nov 26",
      "Nov 28",
    ],
    deployments: [11, 14, 13, 18, 16, 21, 17, 15, 17],
    requests: [240, 268, 292, 315, 304, 358, 342, 375, 366],
  },
  "90d": {
    caption: "Weekly releases over 90 days (zero baseline)",
    deploys: 418,
    deploysDelta: "+64 vs prior 90d",
    successRate: "98.1%",
    failedLabel: "8 failed builds",
    duration: "41s",
    durationDelta: "−9s faster",
    alloc: [49, 31, 15, 5],
    labels: [
      "Sep 06",
      "Sep 20",
      "Oct 04",
      "Oct 18",
      "Nov 01",
      "Nov 15",
      "Nov 28",
    ],
    deployments: [48, 54, 59, 63, 61, 68, 65],
    requests: [185, 210, 245, 278, 312, 348, 366],
  },
};

export const SECTION_META: Record<SectionSlug, SectionInfo> = {
  beranda: {
    slug: "beranda",
    href: "/dashboard",
    title: "Beranda",
    subtitle: "Tampilan kantor 3D interaktif dan aktivitas agen AI secara real-time",
  },
  keuangan: {
    slug: "keuangan",
    href: "/dashboard/keuangan",
    title: "Keuangan",
    subtitle: "Arus kas, tagihan berjalan, dan ringkasan pengeluaran operasional",
  },
  "command-center": {
    slug: "command-center",
    href: "/dashboard/command-center",
    title: "Command Center",
    subtitle: "Kontrol sistem terpusat, status node, dan orkestrasi cepat",
  },
  "daftar-tugas": {
    slug: "daftar-tugas",
    href: "/dashboard/daftar-tugas",
    title: "Daftar Tugas",
    subtitle: "Prioritas harian tim, progres sprint, dan tindak lanjut",
  },
  stok: {
    slug: "stok",
    href: "/dashboard/stok",
    title: "Stok",
    subtitle: "Inventaris unit, ketersediaan sumber daya, dan pembaruan stok",
  },
  arsip: {
    slug: "arsip",
    href: "/dashboard/arsip",
    title: "Arsip",
    subtitle: "Riwayat dokumen, log rilisan lama, dan catatan tersimpan",
  },
  "katalog-agent": {
    slug: "katalog-agent",
    href: "/dashboard/katalog-agent",
    title: "Katalog Agent",
    subtitle: "Daftar AI agent aktif, status otomasi, dan konfigurasi model",
  },
  profile: {
    slug: "profile",
    href: "/dashboard/profile",
    title: "Profile",
    subtitle: "Identitas akun admin, peran akses, dan keamanan sesi",
  },
  settings: {
    slug: "settings",
    href: "/dashboard/settings",
    title: "Settings",
    subtitle: "Preferensi workspace, notifikasi, dan integrasi sistem",
  },
};

export function getSectionByPathname(pathname: string): SectionInfo {
  const normalized = pathname.replace(/\/+$/, "") || "/dashboard";
  const match = Object.values(SECTION_META).find(
    (item) => item.href === normalized
  );
  return match ?? SECTION_META.beranda;
}

export function formatAge(mins: number): string {
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}
