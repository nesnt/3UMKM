export type ProjectStatus = "live" | "building" | "paused" | "failed";

export type ProjectEnvironment = "Production" | "Preview" | "Staging";

export type RangeKey = "7d" | "30d" | "90d";

export type SeriesKey = "deployments" | "requests";

export type SortKey = "updated" | "name" | "requests" | "duration";

export type SectionSlug =
  | "beranda"
  | "keuangan"
  | "command-center"
  | "daftar-tugas"
  | "stok"
  | "arsip"
  | "katalog-agent"
  | "profile"
  | "settings";

export interface ProjectItem {
  id: string;
  name: string;
  domain: string;
  env: ProjectEnvironment;
  region: string;
  status: ProjectStatus;
  branch: string;
  commit: string;
  duration: number;
  requests: number;
  updatedMins: number;
  logs: string;
}

export interface RangeDataset {
  caption: string;
  deploys: number;
  deploysDelta: string;
  successRate: string;
  failedLabel: string;
  duration: string;
  durationDelta: string;
  alloc: [number, number, number, number];
  labels: string[];
  deployments: number[];
  requests: number[];
}

export interface SectionInfo {
  slug: SectionSlug;
  href: string;
  title: string;
  subtitle: string;
}
