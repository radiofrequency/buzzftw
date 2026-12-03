/**
 * Concrete pages under src/pages. Hive slugs are not routes: cards link out
 * via joinUrl, so those URLs are not listed.
 */
import { readdirSync } from "node:fs";
import path from "node:path";

/**
 * `astro build` bundles this module, so import.meta.url is not the source file.
 * The build runs with the repo as cwd.
 */
function defaultPagesDir(): string {
  return path.resolve(process.cwd(), "src/pages");
}

function comparePaths(a: string, b: string): number {
  if (a === "/") return -1;
  if (b === "/") return 1;
  return a.localeCompare(b);
}

function walk(dir: string, prefix: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (entry.isDirectory()) {
      const next = prefix ? `${prefix}/${entry.name}` : entry.name;
      walk(path.join(dir, entry.name), next, out);
      continue;
    }
    if (!entry.name.endsWith(".astro")) continue;
    if (entry.name.includes("[") || entry.name.includes("]")) continue;
    const stem = entry.name.slice(0, -".astro".length);
    const route =
      stem === "index" ? prefix : prefix ? `${prefix}/${stem}` : stem;
    out.push(route ? `/${route}` : "/");
  }
}

/** Pathnames for static .astro pages, home first. */
export function listStaticPagePaths(pagesDir = defaultPagesDir()): string[] {
  const paths: string[] = [];
  walk(pagesDir, "", paths);
  return paths.sort(comparePaths);
}
