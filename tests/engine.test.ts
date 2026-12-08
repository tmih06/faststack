import { beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  deepMergeJson,
  processConditionalBlocks,
  scaffoldProject,
  slugifyProjectName,
  type JsonObject,
} from "../src/engine.ts";
import { scanTemplates, validateSelection, type TemplateCatalog } from "../src/manifest.ts";

const fixtureRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/templates");
let catalog: TemplateCatalog;

beforeAll(async () => {
  catalog = await scanTemplates(fixtureRoot);
});

async function withTempDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(tmpdir(), "faststack-engine-"));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function scaffoldInto(dir: string, extras = ["zzz", "aaa"], styling = "fixture-style") {
  return scaffoldProject({
    catalog,
    targetDir: path.join(dir, "My App"),
    projectName: "My App",
    flavor: "fixture-basic",
    extras,
    styling,
  });
}

describe("template discovery", () => {
  test("scans flavors, extras, styling, and validates manifests", () => {
    expect(catalog.flavors.map((template) => template.name)).toEqual(["fixture-basic", "fixture-other"]);
    expect(catalog.extras.map((template) => template.name)).toEqual(["aaa", "aaa-conflict", "broken", "zzz"]);
    expect(catalog.styling.map((template) => template.name)).toEqual(["fixture-style"]);
    const aaa = catalog.extras.find((template) => template.name === "aaa");
    expect(aaa?.postInstall).toEqual([{ cmd: "echo", args: ["aaa"], when: "install" }]);
    expect(aaa?.notes).toEqual(["aaa note"]);
  });

  test("rejects unknown, inapplicable, and conflicting selections", () => {
    expect(() => validateSelection(catalog, { flavor: "missing", extras: [], styling: "none" })).toThrow("Unknown flavor");
    expect(() => validateSelection(catalog, { flavor: "fixture-other", extras: ["aaa"], styling: "none" })).toThrow(
      "does not apply",
    );
    expect(() =>
      validateSelection(catalog, { flavor: "fixture-basic", extras: ["aaa", "aaa-conflict"], styling: "none" }),
    ).toThrow("conflicts");
  });
});

describe("scaffold engine", () => {
  test("substitutes tokens and evaluates conditional blocks", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      const conditional = await readFile(path.join(result.targetDir, "conditional.txt"), "utf8");
      expect(conditional).toBe("always\naaa yes My App\nstyle yes\nflavor yes\n");
    });
  });

  test("keeps unless branches when the tested extra is absent", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir, [], "none");
      const conditional = await readFile(path.join(result.targetDir, "conditional.txt"), "utf8");
      expect(conditional).toBe("always\nzzz no\nflavor yes\n");
    });
  });

  test("deep-merges package.json with scalar, object, and array semantics", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      const packageJson = JSON.parse(await readFile(path.join(result.targetDir, "package.json"), "utf8")) as JsonObject;
      expect(packageJson.name).toBe("my-app");
      expect(packageJson.scripts).toEqual({
        dev: "echo dev",
        test: "echo test",
        "extra-a": "echo a",
        "extra-z": "echo z",
        style: "echo style",
      });
      expect(packageJson.dependencies).toEqual({
        base: "1.0.0",
        shared: "4.0.0",
        aaa: "1.0.0",
        zzz: "1.0.0",
        "style-lib": "1.0.0",
      });
      expect(packageJson.nested).toEqual({ keep: true, value: "aaa" });
      expect(packageJson.arrayValue).toEqual(["zzz"]);
    });
  });

  test("applies overwrite order from flavor to extras in alphabetical order to styling", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      expect(await readFile(path.join(result.targetDir, "extra-order.txt"), "utf8")).toBe("zzz\n");
      expect(await readFile(path.join(result.targetDir, "overwritten.txt"), "utf8")).toBe("style overwrite My App\n");
      expect(result.overwritten).toContain("overwritten.txt");
      expect(result.overwritten).toContain("extra-order.txt");
    });
  });

  test("copies binary files byte-for-byte without token substitution", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      const binary = await readFile(path.join(result.targetDir, "logo.png"));
      expect(binary).toEqual(Buffer.from("\x89PNG\r\n\x1a\n{{PROJECT_NAME}}\x00\xffbinary", "binary"));
    });
  });

  test("renames dotfile placeholders and marks shell and bin files executable", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      expect(await readFile(path.join(result.targetDir, ".gitignore"), "utf8")).toBe("node_modules\ndist\n");
      expect(await readFile(path.join(result.targetDir, ".npmrc"), "utf8")).toBe("fund=false\n");
      expect(await readFile(path.join(result.targetDir, "cmd/my-app/path.txt"), "utf8")).toBe("path token\n");
      for (const file of ["bin/run.sh", "scripts/tool.sh"]) {
        const mode = (await stat(path.join(result.targetDir, file))).mode & 0o777;
        expect(mode).toBe(0o755);
      }
    });
  });

  test("collects postInstall steps and notes in layer order", async () => {
    await withTempDir(async (dir) => {
      const result = await scaffoldInto(dir);
      expect(result.postInstall).toEqual([{ cmd: "echo", args: ["aaa"], when: "install", source: "aaa" }]);
      expect(result.notes).toEqual(["aaa note", "style note"]);
      expect(result.slugAdjusted).toBe(true);
      expect(result.projectSlug).toBe("my-app");
    });
  });

  test("rejects a non-empty target unless force is enabled", async () => {
    await withTempDir(async (dir) => {
      const target = path.join(dir, "taken");
      await scaffoldProject({
        catalog,
        targetDir: target,
        projectName: "taken",
        flavor: "fixture-other",
        extras: [],
        styling: "none",
      });
      await expect(
        scaffoldProject({
          catalog,
          targetDir: target,
          projectName: "taken",
          flavor: "fixture-other",
          extras: [],
          styling: "none",
        }),
      ).rejects.toThrow("not empty");
      await expect(
        scaffoldProject({
          catalog,
          targetDir: target,
          projectName: "taken",
          flavor: "fixture-other",
          extras: [],
          styling: "none",
          force: true,
        }),
      ).resolves.toMatchObject({ projectSlug: "taken" });
    });
  });

  test("fails invalid conditional markup instead of silently copying it", async () => {
    await withTempDir(async (dir) => {
      await expect(scaffoldInto(dir, ["broken"], "none")).rejects.toThrow("not closed");
    });
  });
});

describe("pure processing helpers", () => {
  test("slugifies names into valid kebab-case slugs", () => {
    expect(slugifyProjectName("My Cool_App!")).toEqual({ slug: "my-cool-app", adjusted: true });
    expect(slugifyProjectName("already-valid")).toEqual({ slug: "already-valid", adjusted: false });
    expect(() => slugifyProjectName("☃")).toThrow("valid package slug");
  });

  test("conditional helper rejects nesting and unmatched endings", () => {
    const enabled = new Set(["x"]);
    expect(processConditionalBlocks("{{#if x}}\nyes\n{{/if}}\n", enabled, "inline")).toBe("yes\n");
    expect(() => processConditionalBlocks("{{/if}}\n", enabled, "bad-end")).toThrow("without a matching start");
    expect(() => processConditionalBlocks("{{#if x}}\n{{#if y}}\n{{/if}}\n", enabled, "nested")).toThrow("nested");
  });

  test("deep merge replaces arrays and merges plain objects recursively", () => {
    expect(
      deepMergeJson(
        { one: { two: 1, three: [1] }, keep: true },
        { one: { four: 2, three: [2, 3] }, keep: false },
      ),
    ).toEqual({ one: { two: 1, three: [2, 3], four: 2 }, keep: false });
  });
});
