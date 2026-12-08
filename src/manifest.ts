import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export type TemplateKind = "flavor" | "extra" | "styling";
export type PostInstallWhen = "install" | "always";

export interface PostInstallStep {
  cmd: string;
  args: string[];
  when?: PostInstallWhen;
}

export interface TemplateManifest {
  schema: 1;
  name: string;
  kind: TemplateKind;
  label: string;
  description: string;
  appliesTo?: string[];
  default?: boolean;
  conflicts?: string[];
  postInstall?: PostInstallStep[];
  notes?: string[];
  group?: string;
  dir: string;
  filesDir: string;
}

export interface TemplateCatalog {
  root: string;
  flavors: TemplateManifest[];
  extras: TemplateManifest[];
  styling: TemplateManifest[];
  all: TemplateManifest[];
}

export interface TemplateSelection {
  flavor: string;
  extras: string[];
  styling: string;
}

export interface ResolvedSelection {
  flavor: TemplateManifest;
  extras: TemplateManifest[];
  styling?: TemplateManifest;
  layers: TemplateManifest[];
}

const kinds = new Set<TemplateKind>(["flavor", "extra", "styling"]);
const flavorOrder = ["web", "fullstack", "fullstack-alchemy", "static", "cli", "go"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(dir: string, message: string): never {
  throw new Error(`Invalid template manifest at ${path.join(dir, "template.json")}: ${message}`);
}

function stringValue(value: unknown, field: string, dir: string): string {
  if (typeof value !== "string" || value.trim() === "") fail(dir, `${field} must be a non-empty string`);
  return value;
}

function stringArray(value: unknown, field: string, dir: string, required: boolean): string[] | undefined {
  if (value === undefined) {
    if (required) fail(dir, `${field} is required`);
    return undefined;
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    fail(dir, `${field} must be an array of non-empty strings`);
  }
  return [...value] as string[];
}

function postInstall(value: unknown, dir: string): PostInstallStep[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) fail(dir, "postInstall must be an array");
  return value.map((entry, index) => {
    if (!isRecord(entry)) fail(dir, `postInstall[${index}] must be an object`);
    const cmd = stringValue(entry.cmd, `postInstall[${index}].cmd`, dir);
    const args = stringArray(entry.args, `postInstall[${index}].args`, dir, true) ?? [];
    const when = entry.when === undefined ? undefined : entry.when;
    if (when !== undefined && when !== "install" && when !== "always") {
      fail(dir, `postInstall[${index}].when must be "install" or "always"`);
    }
    return { cmd, args, when };
  });
}

export function validateManifest(value: unknown, dir: string): TemplateManifest {
  if (!isRecord(value)) fail(dir, "manifest must be an object");
  if (value.schema !== 1) fail(dir, "schema must be 1");
  const name = stringValue(value.name, "name", dir);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) fail(dir, "name must be kebab-case");
  if (name !== path.basename(dir)) fail(dir, `name must match directory name ${path.basename(dir)}`);
  if (typeof value.kind !== "string" || !kinds.has(value.kind as TemplateKind)) {
    fail(dir, 'kind must be "flavor", "extra", or "styling"');
  }
  const kind = value.kind as TemplateKind;
  const label = stringValue(value.label, "label", dir);
  const description = stringValue(value.description, "description", dir);
  const appliesTo = stringArray(value.appliesTo, "appliesTo", dir, kind !== "flavor");
  const conflicts = stringArray(value.conflicts, "conflicts", dir, false);
  const notes = stringArray(value.notes, "notes", dir, false);
  if (value.default !== undefined && typeof value.default !== "boolean") fail(dir, "default must be a boolean");
  if (value.group !== undefined && (typeof value.group !== "string" || value.group.trim() === "")) {
    fail(dir, "group must be a non-empty string");
  }
  return {
    schema: 1,
    name,
    kind,
    label,
    description,
    appliesTo,
    default: value.default as boolean | undefined,
    conflicts,
    postInstall: postInstall(value.postInstall, dir),
    notes,
    group: value.group as string | undefined,
    dir,
    filesDir: path.join(dir, "files"),
  };
}

async function readManifest(dir: string): Promise<TemplateManifest> {
  const manifestPath = path.join(dir, "template.json");
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to read template manifest ${manifestPath}: ${detail}`);
  }
  return validateManifest(parsed, dir);
}

async function directoriesInside(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

function compareFlavorNames(a: string, b: string): number {
  const aIndex = flavorOrder.indexOf(a);
  const bIndex = flavorOrder.indexOf(b);
  if (aIndex !== -1 || bIndex !== -1) {
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  }
  return a.localeCompare(b);
}

export async function scanTemplates(root: string): Promise<TemplateCatalog> {
  const direct = await directoriesInside(root);
  const flavors: TemplateManifest[] = [];
  for (const name of direct) {
    if (name === "extras") continue;
    const manifest = await readManifest(path.join(root, name));
    if (manifest.kind !== "flavor") {
      throw new Error(`Template ${name} is ${manifest.kind}; top-level template directories must be flavors`);
    }
    flavors.push(manifest);
  }

  const extras: TemplateManifest[] = [];
  const styling: TemplateManifest[] = [];
  const extrasRoot = path.join(root, "extras");
  for (const name of await directoriesInside(extrasRoot)) {
    const manifest = await readManifest(path.join(extrasRoot, name));
    if (manifest.kind === "extra") extras.push(manifest);
    else if (manifest.kind === "styling") styling.push(manifest);
    else throw new Error(`Template extras/${name} is a flavor; flavors belong at the templates root`);
  }

  const all = [...flavors, ...extras, ...styling];
  const seen = new Set<string>();
  for (const manifest of all) {
    if (seen.has(manifest.name)) throw new Error(`Duplicate template name ${manifest.name}`);
    seen.add(manifest.name);
  }

  flavors.sort((a, b) => compareFlavorNames(a.name, b.name));
  extras.sort((a, b) => a.name.localeCompare(b.name));
  styling.sort((a, b) => a.name.localeCompare(b.name));
  return { root, flavors, extras, styling, all };
}

export function appliesTo(manifest: TemplateManifest, flavor: string): boolean {
  return manifest.appliesTo?.includes(flavor) ?? false;
}

export function applicableExtras(catalog: TemplateCatalog, flavor: string): TemplateManifest[] {
  return catalog.extras.filter((extra) => appliesTo(extra, flavor));
}

export function applicableStyling(catalog: TemplateCatalog, flavor: string): TemplateManifest[] {
  return catalog.styling.filter((choice) => appliesTo(choice, flavor));
}

export function validateSelection(catalog: TemplateCatalog, selection: TemplateSelection): ResolvedSelection {
  const flavor = catalog.flavors.find((candidate) => candidate.name === selection.flavor);
  if (!flavor) {
    const available = catalog.flavors.map((candidate) => candidate.name).join(", ") || "none";
    throw new Error(`Unknown flavor "${selection.flavor}". Available flavors: ${available}`);
  }

  const requestedExtras = [...new Set(selection.extras)].sort((a, b) => a.localeCompare(b));
  const extras = requestedExtras.map((name) => {
    const extra = catalog.extras.find((candidate) => candidate.name === name);
    if (!extra) throw new Error(`Unknown extra "${name}"`);
    if (!appliesTo(extra, flavor.name)) throw new Error(`Extra "${name}" does not apply to flavor "${flavor.name}"`);
    return extra;
  });

  let styling: TemplateManifest | undefined;
  if (selection.styling !== "none") {
    styling = catalog.styling.find((candidate) => candidate.name === selection.styling);
    if (!styling) throw new Error(`Unknown styling choice "${selection.styling}"`);
    if (!appliesTo(styling, flavor.name)) {
      throw new Error(`Styling "${selection.styling}" does not apply to flavor "${flavor.name}"`);
    }
  }

  const selectedNames = new Set([...extras.map((extra) => extra.name), selection.styling]);
  for (const template of [...extras, ...(styling ? [styling] : [])]) {
    for (const conflict of template.conflicts ?? []) {
      if (selectedNames.has(conflict)) throw new Error(`Template "${template.name}" conflicts with "${conflict}"`);
    }
  }

  const layers = [flavor, ...extras, ...(styling ? [styling] : [])];
  return { flavor, extras, styling, layers };
}
