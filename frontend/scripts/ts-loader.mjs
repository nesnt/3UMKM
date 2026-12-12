/**
 * Loader kecil untuk tes Node: menyelesaikan import relatif tanpa ekstensi
 * ke file .ts, alias "@/..." ke folder frontend, dan membaca .json sebagai ESM.
 */
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts"];

export async function resolve(specifier, context, nextResolve) {
  let target = null;
  if (specifier.startsWith("@/")) {
    target = new URL(specifier.slice(2), ROOT);
  } else if (
    (specifier.startsWith(".") || specifier.startsWith("..")) &&
    context.parentURL
  ) {
    target = new URL(specifier, context.parentURL);
  }

  if (target && !/\.[a-z0-9]+$/i.test(target.pathname)) {
    for (const ext of EXTENSIONS) {
      const url = new URL(target.href + ext);
      if (isFile(url)) {
        // Jangan set format: biarkan Node memakai transform TypeScript (.ts).
        return { url: url.href, shortCircuit: true };
      }
    }
  }

  return nextResolve(specifier, context);
}

function isFile(url) {
  try {
    return statSync(fileURLToPath(url)).isFile();
  } catch {
    return false;
  }
}

export async function load(url, context, nextLoad) {
  if (url.endsWith(".json")) {
    const text = readFileSync(fileURLToPath(url), "utf8");
    return { format: "module", source: `export default ${text};`, shortCircuit: true };
  }
  return nextLoad(url, context);
}
