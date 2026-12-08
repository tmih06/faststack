import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { brotliCompressSync } from "node:zlib";

interface ManifestEntry {
  file: string;
  src?: string;
  isEntry?: boolean;
  isDynamicEntry?: boolean;
  imports?: string[];
  css?: string[];
}

type Manifest = Record<string, ManifestEntry>;

const budgets = {
  coldEntryJs: 150 * 1024,
  routeStartupJs: 50 * 1024,
  firstViewCss: 20 * 1024,
} as const;

function findManifest(): string {
  const candidates = [
    "dist/.vite/manifest.json",
    "dist/client/.vite/manifest.json",
    "dist/manifest.json",
    "dist/client/manifest.json",
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(`No Vite manifest found. Tried: ${candidates.join(", ")}`);
}

function readManifest(path: string): Manifest {
  // SAFETY: Vite writes this manifest shape; missing optional fields are handled with defaults below.
  return JSON.parse(readFileSync(path, "utf8")) as Manifest;
}

function assetRootFor(manifestPath: string): string {
  const parent = dirname(manifestPath);

  return basename(parent) === ".vite" ? dirname(parent) : parent;
}

function collectClosure(manifest: Manifest, key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) {
    return seen;
  }

  const entry = manifest[key];

  if (!entry) {
    return seen;
  }

  seen.add(key);

  for (const imported of entry.imports ?? []) {
    collectClosure(manifest, imported, seen);
  }

  return seen;
}

function compressedFileSize(root: string, file: string): number {
  return brotliCompressSync(readFileSync(join(root, file))).byteLength;
}

function jsBytes(root: string, manifest: Manifest, keys: ReadonlySet<string>): number {
  let total = 0;

  for (const key of keys) {
    const entry = manifest[key];

    if (entry?.file.endsWith(".js")) {
      total += compressedFileSize(root, entry.file);
    }
  }

  return total;
}

function cssBytes(root: string, manifest: Manifest, keys: ReadonlySet<string>): number {
  let total = 0;
  const files = new Set<string>();

  for (const key of keys) {
    for (const file of manifest[key]?.css ?? []) {
      files.add(file);
    }
  }

  for (const file of files) {
    total += compressedFileSize(root, file);
  }

  return total;
}

function formatKiB(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KiB`;
}

function report(label: string, actual: number, budget: number): boolean {
  const passed = actual <= budget;
  const marker = passed ? "ok" : "over";

  console.log(`${marker} ${label}: ${formatKiB(actual)} / ${formatKiB(budget)}`);

  return passed;
}

const manifestPath = findManifest();
const manifest = readManifest(manifestPath);
const assetRoot = assetRootFor(manifestPath);
const entries = Object.keys(manifest).filter((key) => manifest[key]?.isEntry === true);
const dynamicEntries = Object.keys(manifest).filter(
  (key) => manifest[key]?.isDynamicEntry === true,
);
const coldEntry = entries[0];

if (!coldEntry) {
  throw new Error("The Vite manifest contains no cold entry");
}

const coldKeys = collectClosure(manifest, coldEntry);
const coldJs = jsBytes(assetRoot, manifest, coldKeys);
const firstViewCss = cssBytes(assetRoot, manifest, coldKeys);
let largestRouteStartup = 0;

for (const key of dynamicEntries) {
  const routeKeys = collectClosure(manifest, key);
  const incrementalKeys = new Set<string>();

  for (const routeKey of routeKeys) {
    if (!coldKeys.has(routeKey)) {
      incrementalKeys.add(routeKey);
    }
  }

  largestRouteStartup = Math.max(
    largestRouteStartup,
    jsBytes(assetRoot, manifest, incrementalKeys),
  );
}

const results = [
  report("cold-entry JS", coldJs, budgets.coldEntryJs),
  report("largest route startup JS", largestRouteStartup, budgets.routeStartupJs),
  report("first-view CSS", firstViewCss, budgets.firstViewCss),
];

if (results.includes(false)) {
  process.exitCode = 1;
}
