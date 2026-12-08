import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  confirm,
  groupMultiselect,
  intro,
  isCancel,
  log,
  note,
  outro,
  select,
  spinner,
  text,
} from "@clack/prompts";
import { scaffoldProject, slugifyProjectName, type JsonObject } from "./engine.ts";
import {
  applicableExtras,
  applicableStyling,
  scanTemplates,
  validateSelection,
  type TemplateManifest,
} from "./manifest.ts";
import { runPostScaffold } from "./runner.ts";

class CancelledError extends Error {
  constructor() {
    super("Scaffolding cancelled");
  }
}

interface CliFlags {
  name?: string;
  flavor?: string;
  styling?: string;
  extras?: string;
  noExtras?: boolean;
  yes?: boolean;
  noInstall?: boolean;
  noGit?: boolean;
  force?: boolean;
  help?: boolean;
  version?: boolean;
}

function templatesDir(): string {
  const override = process.env.FASTSTACK_TEMPLATES_DIR?.trim();
  if (override) return path.resolve(override);
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../templates");
}

function packageVersion(): string {
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const raw = readFileSync(path.resolve(here, "../package.json"), "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && "version" in parsed && typeof parsed.version === "string") {
      return parsed.version;
    }
  } catch {
    return "0.1.0";
  }
  return "0.1.0";
}

function printHelp(): void {
  console.log(`faststack — scaffold bun-first projects

USAGE
  faststack [dir] [options]

OPTIONS
  --name <name>          Project display name
  --flavor <flavor>      web, fullstack, fullstack-alchemy, static, cli, or go
  --styling <choice>     tailwind, stylex, or none
  --extras <a,b,c>       Comma-separated extras to enable
  --no-extras            Disable every optional extra
  -y, --yes              Accept defaults and never prompt
  --no-install           Skip bun install
  --no-git               Skip git init
  --force                Write into a non-empty target directory
  -h, --help             Show this help
  -v, --version          Show the version

EXAMPLES
  npx faststack my-app
  npx faststack api --flavor cli --no-extras --yes
  bunx faststack app --flavor web --styling tailwind --extras hk,skills`);
}

function ensureNotCancelled<Value>(value: Value): Exclude<Value, symbol> {
  if (isCancel(value)) throw new CancelledError();
  return value as Exclude<Value, symbol>;
}

function parseExtras(value: string | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function compareStyling(a: TemplateManifest, b: TemplateManifest): number {
  const order = ["tailwind", "stylex"];
  const aIndex = order.indexOf(a.name);
  const bIndex = order.indexOf(b.name);
  if (aIndex !== -1 || bIndex !== -1) {
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  }
  return a.name.localeCompare(b.name);
}

function defaultStyling(choices: TemplateManifest[]): string {
  return choices.some((choice) => choice.name === "tailwind") ? "tailwind" : choices[0]?.name ?? "none";
}

function extrasByGroup(extras: TemplateManifest[]): Record<string, { value: string; label: string; hint: string }[]> {
  const grouped: Record<string, { value: string; label: string; hint: string }[]> = {};
  for (const extra of extras) {
    const group = extra.group ?? "Other";
    grouped[group] ??= [];
    grouped[group].push({ value: extra.name, label: extra.label, hint: extra.description });
  }
  return grouped;
}

function relativeDisplayPath(targetDir: string): string {
  const relative = path.relative(process.cwd(), targetDir);
  return relative && !relative.startsWith("..") ? relative : targetDir;
}

function scriptNames(packageJson: JsonObject | undefined): Set<string> {
  const scripts = packageJson?.scripts;
  if (typeof scripts !== "object" || scripts === null || Array.isArray(scripts)) return new Set();
  return new Set(Object.keys(scripts));
}

function nextSteps(
  targetDir: string,
  packageJson: JsonObject | undefined,
  install: boolean,
  hasGoMod: boolean,
): string[] {
  const steps = [`cd ${relativeDisplayPath(targetDir)}`];
  const scripts = scriptNames(packageJson);
  if (packageJson && !install) steps.push("bun install");
  if (scripts.has("dev")) steps.push("bun run dev");
  else if (scripts.has("build")) steps.push("bun run build");
  else if (hasGoMod) {
    if (!install) steps.push("go mod download");
    steps.push("make test", "make build");
  }
  return steps;
}

async function chooseInteractively(options: {
  flags: CliFlags;
  dirArg?: string;
  flavors: TemplateManifest[];
  catalogExtras: TemplateManifest[];
  catalogStyling: TemplateManifest[];
}): Promise<{
  projectName: string;
  flavor: string;
  styling: string;
  extras: string[];
  git: boolean;
  install: boolean;
}> {
  const defaultName = options.flags.name ?? (options.dirArg ? path.basename(path.resolve(options.dirArg)) : "faststack-app");
  const projectName = options.flags.name ?? ensureNotCancelled(await text({
    message: "Project name",
    defaultValue: defaultName,
    placeholder: defaultName,
    validate: (value) => {
      try {
        slugifyProjectName(value || defaultName);
        return undefined;
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    },
  }));

  const flavor = options.flags.flavor ?? ensureNotCancelled(await select({
    message: "Choose a flavor",
    options: options.flavors.map((manifest) => ({
      value: manifest.name,
      label: manifest.label,
      hint: manifest.description,
    })),
    initialValue: options.flavors[0]?.name,
  }));

  const stylingChoices = applicableStyling({ root: "", flavors: [], extras: [], styling: options.catalogStyling, all: [] }, flavor).sort(compareStyling);
  let styling = options.flags.styling;
  if (!styling && stylingChoices.length > 0) {
    styling = ensureNotCancelled(await select({
      message: "Choose styling",
      options: [
        ...stylingChoices.map((manifest) => ({ value: manifest.name, label: manifest.label, hint: manifest.description })),
        { value: "none", label: "None", hint: "No styling system" },
      ],
      initialValue: defaultStyling(stylingChoices),
    }));
  }
  styling ??= stylingChoices.length > 0 ? defaultStyling(stylingChoices) : "none";

  const extras = applicableExtras({ root: "", flavors: [], extras: options.catalogExtras, styling: [], all: [] }, flavor);
  let selectedExtras: string[];
  if (options.flags.noExtras) selectedExtras = [];
  else {
    const explicit = parseExtras(options.flags.extras);
    if (explicit) selectedExtras = explicit;
    else if (extras.length > 0) {
      selectedExtras = ensureNotCancelled(await groupMultiselect({
        message: "Add extras",
        options: extrasByGroup(extras),
        initialValues: extras.filter((extra) => extra.default === true).map((extra) => extra.name),
        required: false,
        selectableGroups: true,
        groupSpacing: 1,
      }));
    } else selectedExtras = [];
  }

  const git = options.flags.noGit ? false : ensureNotCancelled(await confirm({ message: "Initialize git?", initialValue: true }));
  const install = options.flags.noInstall ? false : ensureNotCancelled(await confirm({ message: "Install dependencies?", initialValue: true }));
  return { projectName, flavor, styling, extras: selectedExtras, git, install };
}

function nonInteractiveChoices(options: {
  flags: CliFlags;
  dirArg: string;
  flavors: TemplateManifest[];
  extras: TemplateManifest[];
  stylingTemplates: TemplateManifest[];
}): {
  projectName: string;
  flavor: string;
  styling: string;
  extras: string[];
  git: boolean;
  install: boolean;
} {
  const projectName = options.flags.name ?? path.basename(path.resolve(options.dirArg));
  const flavor = options.flags.flavor ?? options.flavors[0]?.name;
  if (!flavor) throw new Error("No flavors were found in the templates directory");
  const partialCatalog = { root: "", flavors: [], extras: [], styling: options.stylingTemplates, all: [] };
  const stylingChoices = applicableStyling(partialCatalog, flavor).sort(compareStyling);
  const styling = options.flags.styling ?? (stylingChoices.length > 0 ? defaultStyling(stylingChoices) : "none");
  const applicable = applicableExtras({ root: "", flavors: [], extras: options.extras, styling: [], all: [] }, flavor);
  const explicit = parseExtras(options.flags.extras);
  const extras = options.flags.noExtras ? [] : explicit ?? applicable.filter((extra) => extra.default === true).map((extra) => extra.name);
  return {
    projectName,
    flavor,
    styling,
    extras,
    git: options.flags.noGit !== true,
    install: options.flags.noInstall !== true,
  };
}

export async function runCli(argv: string[]): Promise<number> {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      name: { type: "string" },
      flavor: { type: "string" },
      styling: { type: "string" },
      extras: { type: "string" },
      "no-extras": { type: "boolean" },
      yes: { type: "boolean", short: "y" },
      "no-install": { type: "boolean" },
      "no-git": { type: "boolean" },
      force: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });

  const flags: CliFlags = {
    name: parsed.values.name as string | undefined,
    flavor: parsed.values.flavor as string | undefined,
    styling: parsed.values.styling as string | undefined,
    extras: parsed.values.extras as string | undefined,
    noExtras: parsed.values["no-extras"] === true,
    yes: parsed.values.yes === true,
    noInstall: parsed.values["no-install"] === true,
    noGit: parsed.values["no-git"] === true,
    force: parsed.values.force === true,
    help: parsed.values.help === true,
    version: parsed.values.version === true,
  };

  if (flags.help) {
    printHelp();
    return 0;
  }
  if (flags.version) {
    console.log(packageVersion());
    return 0;
  }
  if (parsed.positionals.length > 1) throw new Error(`Expected at most one target directory, got ${parsed.positionals.length}`);
  if (flags.extras !== undefined && flags.noExtras) throw new Error("Use either --extras or --no-extras, not both");

  const dirArg = parsed.positionals[0];
  const automaticYes = flags.yes === true || process.stdout.isTTY !== true;
  if (automaticYes && !dirArg) {
    throw new Error("A target directory is required with --yes or non-interactive output");
  }

  const catalog = await scanTemplates(templatesDir());
  if (catalog.flavors.length === 0) throw new Error(`No flavor templates found in ${catalog.root}`);

  const interactive = !automaticYes;
  if (interactive) intro("faststack");

  const choices = interactive
    ? await chooseInteractively({
        flags,
        dirArg,
        flavors: catalog.flavors,
        catalogExtras: catalog.extras,
        catalogStyling: catalog.styling,
      })
    : nonInteractiveChoices({
        flags,
        dirArg: dirArg ?? "",
        flavors: catalog.flavors,
        extras: catalog.extras,
        stylingTemplates: catalog.styling,
      });

  validateSelection(catalog, { flavor: choices.flavor, extras: choices.extras, styling: choices.styling });
  const { slug, adjusted } = slugifyProjectName(choices.projectName);
  const targetDir = path.resolve(dirArg ?? slug);
  if (adjusted) {
    const message = `Project slug adjusted to ${slug}`;
    if (interactive) log.info(message);
    else console.log(message);
  }

  const useSpinner = interactive;
  const progress = useSpinner ? spinner() : undefined;
  const say = (message: string) => {
    if (progress) progress.message(message);
    else console.log(message);
  };
  if (progress) progress.start("Scaffolding template files");
  else console.log("Scaffolding template files");

  const scaffolded = await scaffoldProject({
    catalog,
    targetDir,
    projectName: choices.projectName,
    flavor: choices.flavor,
    extras: choices.extras,
    styling: choices.styling,
    force: flags.force,
  });

  say("Merging package metadata");
  if (choices.git) say("Initializing git");
  if (choices.install) say("Installing dependencies");
  const post = await runPostScaffold({
    targetDir,
    git: choices.git,
    install: choices.install,
    postInstall: scaffolded.postInstall,
  });
  if (post.warnings.length === 0) say("Finishing project setup");
  else say("Finishing project setup with warnings");
  if (progress) progress.stop("Project scaffolded");

  const summary = [
    `name: ${scaffolded.projectName}`,
    `slug: ${scaffolded.projectSlug}`,
    `path: ${relativeDisplayPath(targetDir)}`,
    `flavor: ${choices.flavor}`,
    `styling: ${choices.styling}`,
    `extras: ${choices.extras.length > 0 ? choices.extras.join(", ") : "none"}`,
  ].join("\n");
  if (interactive) note(summary, "Summary");
  else console.log(summary);

  for (const warning of post.warnings) {
    const message = `${warning.label} failed; run manually: ${warning.command}\n${warning.detail}`;
    if (interactive) log.warn(message);
    else console.warn(`warning: ${message}`);
  }

  const allNotes = [...scaffolded.notes];
  if (allNotes.length > 0) {
    const message = allNotes.map((item) => `- ${item}`).join("\n");
    if (interactive) note(message, "Template notes");
    else console.log(`template notes:\n${message}`);
  }

  const steps = nextSteps(
    targetDir,
    scaffolded.packageJson,
    choices.install,
    scaffolded.filesWritten.includes("go.mod"),
  );
  const message = `Next steps:\n${steps.map((step) => `  ${step}`).join("\n")}`;
  if (interactive) {
    note(message, "Ready");
    outro("Happy building");
  } else console.log(message);
  return 0;
}

export function isCancelledError(error: unknown): boolean {
  return error instanceof CancelledError;
}
