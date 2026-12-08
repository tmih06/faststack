import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, chmodSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
type JsonObject = { [key: string]: JsonValue };

const binaryExtensions = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".woff", ".woff2",
  ".ttf", ".otf", ".avif", ".mp4", ".webm", ".pdf",
]);

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "faststack-app";
}

function isObject(value: JsonValue | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge(base: JsonObject, next: JsonObject): JsonObject {
  const output: JsonObject = { ...base };

  for (const [key, value] of Object.entries(next)) {
    const previous = output[key];
    output[key] = isObject(previous) && isObject(value) ? deepMerge(previous, value) : value;
  }

  return output;
}

function walk(directory: string): string[] {
  const output: string[] = [];

  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) output.push(...walk(full));
    else output.push(full);
  }

  return output.sort();
}

function substitute(text: string, name: string, slug: string): string {
  return text.replaceAll("{{PROJECT_NAME}}", name).replaceAll("{{PROJECT_SLUG}}", slug);
}

function resolveConditionals(text: string, selected: ReadonlySet<string>): string {
  const output: string[] = [];
  let inBlock = false;
  let keep = true;

  for (const line of text.split("\n")) {
    const start = line.match(/^\s*\{\{#(if|unless) ([^}]+)\}\}\s*$/);

    if (start) {
      if (inBlock) throw new Error(`Nested conditional block: ${line}`);
      inBlock = true;
      const positive = selected.has(start[2].trim());
      keep = start[1] === "if" ? positive : !positive;
      continue;
    }

    if (/^\s*\{\{\/if\}\}\s*$/.test(line)) {
      inBlock = false;
      keep = true;
      continue;
    }

    if (!inBlock || keep) output.push(line);
  }

  if (inBlock) throw new Error("Unclosed conditional block");
  return output.join("\n");
}

const flavor = argValue("flavor") ?? "web";
const styling = argValue("styling") ?? (flavor === "static" ? "tailwind" : "tailwind");
const name = argValue("name") ?? "Faststack Demo";
const slug = slugify(name);
const out = argValue("out");
const extrasArg = argValue("extras");
const defaultExtras = flavor === "static"
  ? ["size-budget"]
  : ["agentation", "react-compiler", "react-doctor", "redact", "size-budget"];
const extras = (extrasArg === undefined
  ? defaultExtras
  : extrasArg === "" || extrasArg === "none"
    ? []
    : extrasArg.split(",").map((item) => item.trim()).filter(Boolean)
).sort();

if (!out) {
  console.error("usage: bun dev-scaffold.ts --flavor web --styling tailwind --extras a,b --out <dir> [--name Name]");
  process.exit(1);
}

const root = import.meta.dirname;
const sources = [path.join(root, "templates", flavor, "files")];
for (const extra of extras) sources.push(path.join(root, "templates", "extras", extra, "files"));
if (styling !== "none") sources.push(path.join(root, "templates", "extras", styling, "files"));

for (const source of sources) {
  if (!existsSync(source)) throw new Error(`Missing template files directory: ${source}`);
}

const selected = new Set([flavor, `styling-${styling}`, ...extras, styling]);
const target = path.resolve(out);
mkdirSync(target, { recursive: true });
const packageJsons = new Map<string, JsonObject>();

for (const sourceRoot of sources) {
  for (const file of walk(sourceRoot)) {
    const relative = path.relative(sourceRoot, file);
    const renamed = relative.replace(/^_gitignore$/, ".gitignore").replace(/^_npmrc$/, ".npmrc");
    const extension = path.extname(file).toLowerCase();
    const destination = path.join(target, renamed);
    mkdirSync(path.dirname(destination), { recursive: true });

    if (binaryExtensions.has(extension)) {
      copyFileSync(file, destination);
    } else {
      const processed = resolveConditionals(substitute(readFileSync(file, "utf8"), name, slug), selected);
      if (path.basename(file) === "package.json") {
        packageJsons.set(renamed, deepMerge(packageJsons.get(renamed) ?? {}, JSON.parse(processed)));
      } else {
        writeFileSync(destination, processed);
      }
    }

    if (file.endsWith(".sh") || relative.startsWith(`bin${path.sep}`)) chmodSync(destination, 0o755);
  }
}

for (const [relative, data] of packageJsons) {
  const destination = path.join(target, relative);
  mkdirSync(path.dirname(destination), { recursive: true });
  writeFileSync(destination, `${JSON.stringify(data, null, 2)}\n`);
}

if (argValue("git") !== "false") {
  spawnSync("git", ["init", "-q"], { cwd: target, stdio: "ignore" });
}

console.log(`scaffolded ${flavor} (${styling}; extras: ${extras.join(",") || "none"}) into ${target}`);
