export type CatalogAgentCategory =
  | "Manajemen"
  | "Keuangan"
  | "Operasional"
  | "Pemasaran"
  | "Analisis";

export type CatalogAgentWorkState = "bekerja" | "standby" | "menunggu";

export interface CatalogAgentAvatarSpec {
  skin: string;
  hair: string;
  style: "short" | "bob" | "bun" | "long";
  outfit: string;
  acc: ("glasses" | "tie" | "hardhat" | "headset" | "pencil" | "headband")[];
  accColor: string;
}

export interface CatalogAgentDefinition {
  /** Matches office key in config.ts (e.g. 'kasir', 'akuntan', 'balas_chat') */
  id: string;
  /** Matches backend / Supabase agents.code (e.g. 'kasir_agent', 'akuntan_agent') */
  backendCode: string;
  nama: string;
  kategori: CatalogAgentCategory;
  defaultActive: boolean;
  lockedActive?: boolean;
  /** Problem codes from setup questionnaire (problem_options.code) */
  problemCodes: string[];
  problemLabels: string[];
  warna: [string, string];
  avatar: CatalogAgentAvatarSpec;
  ringkas: string;
  tugas: string[];
  keahlian: string[];
  aktivitasDefault: Record<CatalogAgentWorkState, string>;
}

export interface ResolvedCatalogAgent extends CatalogAgentDefinition {
  aktif: boolean;
  kerja: CatalogAgentWorkState;
  aktivitasText: string;
  rekomendasiLabel: string | null;
}
