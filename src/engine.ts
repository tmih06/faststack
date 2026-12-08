import { chmod, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateSelection, type PostInstallStep, type TemplateCatalog, type TemplateManifest } from "./manifest.ts";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface ScaffoldOptions {
  catalog: TemplateCatalog;
  targetDir: string;
  projectName: string;
  flavor: string;
  extras: string[];
  styling: string;
  force?: boolean;
}

export interface ScaffoldWarning {
  message: string;
}

export interface ResolvedPostInstallStep extends PostInstallStep {
  source: string;
}

export interface ScaffoldResult {
  targetDir: string;
  projectName: string;
  projectSlug: string;
  slugAdjusted: boolean;
  filesWritten: string[];
  overwritten: string[];
  packageJson?: JsonObject;
  postInstall: ResolvedPostInstallStep[];
  notes: string[];
}

const binaryExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".ico",
  ".webp",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".avif",
  ".mp4",
  ".webm",
  ".pdf",
]);

export function slugifyProjectName(projectName: string): { slug: string; adjusted: boolean } {
  const slug = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`Project name "${projectName}" cannot be converted to a valid package slug`);
  }
  return { slug, adjusted: slug !== projectName };
}

function isPlainObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cloneJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map((item) => cloneJson(item));
  if (isPlainObject(value)) {
    const copy: JsonObject = {};
    for (const [key, item] of Object.entries(value)) copy[key] = cloneJson(item);
    return copy;
  }
  return value;
}

export function deepMergeJson(base: JsonValue, override: JsonValue): JsonValue {
  if (Array.isArray(override)) return cloneJson(override);
  if (isPlainObject(base) && isPlainObject(override)) {
    const merged: JsonObject = {};
    for (const [key, value] of Object.entries(base)) merged[key] = cloneJson(value);
    for (const [key, value] of Object.entries(override)) {
      merged[key] = key in merged ? deepMergeJson(merged[key], value) : cloneJson(value);
    }
    return merged;
  }
  return cloneJson(override);
}

export function processConditionalBlocks(source: string, enabled: ReadonlySet<string>, fileLabel: string): string {
  const lines = source.split(/(?<=\n)/);
  if (lines.at(-1) === "") lines.pop();
  const output: string[] = [];
  let conditional: { key: string; invert: boolean; keeping: boolean } | undefined;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r?\n$/, "");
    const newline = rawLine.slice(line.length);
    const open = /^\{\{#(if|unless)\s+([a-z0-9-]+)\}\}\s*$/.exec(line.trim());
    if (open) {
      if (conditional) throw new Error(`${fileLabel}: nested conditional blocks are not supported`);
      const key = open[2];
      const invert = open[1] === "unless";
      const enabledValue = enabled.has(key);
      conditional = { key, invert, keeping: invert ? !enabledValue : enabledValue };
      continue;
    }
    if (/^\{\{\/if\}\}\s*$/.test(line.trim())) {
      if (!conditional) throw new Error(`${fileLabel}: conditional end without a matching start`);
      conditional = undefined;
      continue;
    }
    if (!conditional || conditional.keeping) output.push(line + newline);
  }

  if (conditional) throw new Error(`${fileLabel}: conditional block for ${conditional.key} is not closed`);
  return output.join("");
}

export function substituteTokens(source: string, projectName: string, projectSlug: string): string {
  return source.replaceAll("{{PROJECT_NAME}}", projectName).replaceAll("{{PROJECT_SLUG}}", projectSlug);
}

export function processTextTemplate(
  source: string,
  projectName: string,
  projectSlug: string,
  enabled: ReadonlySet<string>,
  fileLabel: string,
): string {
  const conditioned = processConditionalBlocks(source, enabled, fileLabel);
  return substituteTokens(conditioned, projectName, projectSlug);
}

function isBinaryFile(relativePath: string): boolean {
  return binaryExtensions.has(path.posix.extname(relativePath).toLowerCase());
}

function renamedRelativePath(relativePath: string, projectSlug: string): string {
  const basename = path.posix.basename(relativePath);
  const renamed = basename === "_gitignore" ? ".gitignore" : basename === "_npmrc" ? ".npmrc" : basename;
  return path.posix
    .join(path.posix.dirname(relativePath), renamed)
    .replaceAll("{{PROJECT_SLUG}}", projectSlug);
}

function isExecutablePath(relativePath: string): boolean {
  return relativePath.endsWith(".sh") || relativePath.split("/")[0] === "bin";
}

async function walkFiles(root: string, prefix = ""): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...(await walkFiles(fullPath, relative)));
    else if (entry.isFile()) files.push(relative);
    else throw new Error(`Unsupported template file type at ${fullPath}`);
  }
  return files;
}

async function existingRelativeFiles(root: string): Promise<Set<string>> {
  try {
    const rootStat = await stat(root);
    if (!rootStat.isDirectory()) throw new Error(`Target ${root} exists and is not a directory`);
    return new Set(await walkFiles(root));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Set();
    throw error;
  }
}

async function assertTargetDirectory(targetDir: string, force: boolean): Promise<void> {
  let targetStat;
  try {
    targetStat = await stat(targetDir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (!targetStat.isDirectory()) throw new Error(`Target ${targetDir} exists and is not a directory`);
  const entries = await readdir(targetDir);
  if (entries.length > 0 && !force) {
    throw new Error(`Target directory ${targetDir} is not empty. Re-run with --force to write into it anyway.`);
  }
}

function enabledConditions(selection: ReturnType<typeof validateSelection>, stylingName: string): Set<string> {
  return new Set([
    selection.flavor.name,
    `flavor-${selection.flavor.name}`,
    `styling-${stylingName}`,
    ...selection.extras.map((extra) => extra.name),
  ]);
}

function parsePackageJson(source: string, label: string): JsonObject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${label}: package.json is invalid after token substitution: ${detail}`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${label}: package.json must contain a JSON object`);
  }
  return parsed as JsonObject;
}

async function writePayloadFile(
  targetDir: string,
  relativePath: string,
  data: string | Buffer,
  executable: boolean,
): Promise<void> {
  const targetPath = path.join(targetDir, ...relativePath.split("/"));
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, data);
  if (executable) await chmod(targetPath, 0o755);
}

export async function scaffoldProject(options: ScaffoldOptions): Promise<ScaffoldResult> {
  const projectName = options.projectName.trim();
  if (!projectName) throw new Error("Project name must not be empty");
  const { slug, adjusted } = slugifyProjectName(projectName);
  const selection = validateSelection(options.catalog, {
    flavor: options.flavor,
    extras: options.extras,
    styling: options.styling,
  });
  const targetDir = path.resolve(options.targetDir);
  await assertTargetDirectory(targetDir, options.force === true);

  const enabled = enabledConditions(selection, options.styling);
  const preexisting = await existingRelativeFiles(targetDir);
  const written = new Set<string>();
  const overwritten: string[] = [];
  let packageJson: JsonObject | undefined;
  const postInstall: ResolvedPostInstallStep[] = [];
  const notes: string[] = [];

  for (const layer of selection.layers) {
    notes.push(...(layer.notes ?? []));
    for (const step of layer.postInstall ?? []) postInstall.push({ ...step, source: layer.name });
    let templateFiles: string[];
    try {
      templateFiles = await walkFiles(layer.filesDir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Template ${layer.name} is missing its required files/ directory`);
      }
      throw error;
    }

    for (const sourceRelative of templateFiles) {
      const outputRelative = renamedRelativePath(sourceRelative, slug);
      const sourcePath = path.join(layer.filesDir, ...sourceRelative.split("/"));
      const label = `${layer.name}/${sourceRelative}`;
      if (preexisting.has(outputRelative) || written.has(outputRelative)) overwritten.push(outputRelative);

      if (isBinaryFile(sourceRelative)) {
        await writePayloadFile(targetDir, outputRelative, await readFile(sourcePath), isExecutablePath(outputRelative));
        written.add(outputRelative);
        continue;
      }

      const source = await readFile(sourcePath, "utf8");
      const processed = processTextTemplate(source, projectName, slug, enabled, label);
      if (sourceRelative === "package.json") {
        const parsed = parsePackageJson(processed, label);
        packageJson = packageJson ? (deepMergeJson(packageJson, parsed) as JsonObject) : parsed;
        continue;
      }
      await writePayloadFile(targetDir, outputRelative, processed, isExecutablePath(outputRelative));
      written.add(outputRelative);
    }
  }

  if (packageJson) {
    await writePayloadFile(targetDir, "package.json", `${JSON.stringify(packageJson, null, 2)}\n`, false);
    written.add("package.json");
  }

  return {
    targetDir,
    projectName,
    projectSlug: slug,
    slugAdjusted: adjusted,
    filesWritten: [...written].sort((a, b) => a.localeCompare(b)),
    overwritten,
    packageJson,
    postInstall,
    notes,
  };
}

export function postInstallForFlavorlessCheck(manifest: TemplateManifest): ResolvedPostInstallStep[] {
  return (manifest.postInstall ?? []).map((step) => ({ ...step, source: manifest.name }));
}
