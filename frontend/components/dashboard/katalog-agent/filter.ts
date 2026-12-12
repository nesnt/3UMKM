import type { CatalogAgentCategory, CatalogAgentDefinition } from "./types";

export type CategoryFilter = "Semua" | CatalogAgentCategory;

export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase();
}

/** Pencarian tidak sensitif huruf besar/kecil pada nama, kategori, ringkasan, tugas, dan keahlian. */
export function matchesQuery(
  agent: Pick<
    CatalogAgentDefinition,
    "nama" | "kategori" | "ringkas" | "tugas" | "keahlian"
  >,
  query: string
): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  const haystack = [
    agent.nama,
    agent.kategori,
    agent.ringkas,
    ...agent.tugas,
    ...agent.keahlian,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

/** Filter kategori + pencarian. Kategori "Semua" berarti tanpa filter kategori. */
export function filterAgents<T extends CatalogAgentDefinition>(
  agents: readonly T[],
  category: CategoryFilter,
  query: string
): T[] {
  return agents.filter(
    (agent) =>
      (category === "Semua" || agent.kategori === category) &&
      matchesQuery(agent, query)
  );
}

/** Jumlah agent per kategori untuk badge pill, mengikuti pencarian yang aktif. */
export function countByCategory(
  agents: readonly CatalogAgentDefinition[],
  categories: readonly CategoryFilter[],
  query: string
): Record<CategoryFilter, number> {
  const counts = Object.fromEntries(
    categories.map((category) => [category, 0])
  ) as Record<CategoryFilter, number>;
  for (const agent of agents) {
    if (!matchesQuery(agent, query)) continue;
    counts.Semua = (counts.Semua ?? 0) + 1;
    counts[agent.kategori] = (counts[agent.kategori] ?? 0) + 1;
  }
  return counts;
}
