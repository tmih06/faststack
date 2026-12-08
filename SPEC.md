# faststack SPEC

Locked decisions for faststack v1. Every implementer works against this document.
When reality disagrees with the spec, fix the spec in the same commit that diverges.

## 1. Product

`faststack` is an interactive scaffolding CLI that generates ready-to-work projects
from opinionated, composable templates.

- Run it with `npx faststack` or `npm create faststack` or `bunx faststack`.
- The CLI itself is **runtime-agnostic**: it must execute correctly on Node >= 20
  and on Bun. No Bun-only APIs (`Bun.*`) and no Node-only APIs that lack in Bun.
  npx executes bins with Node, so Node compatibility is the hard requirement.
- Generated projects are **bun-first**: bun as package manager, `bun test`,
  bun scripts, `engines.bun` where the user's canon requires it.
- Interactive TUI is the heart of the product. It must feel like the best modern
  scaffold CLIs (create-vite, create-t3-app): clean selects, grouped multiselect
  with pre-checked defaults, spinners, a final summary, and copy-pastable next steps.
- Extendable by construction: adding a flavor or an extra means adding one
  directory with a manifest. No CLI code changes. The owner updates the stack
  over time by editing template files, not the engine.

## 2. CLI UX flow

```
$ npx faststack [dir]

1. text     project name          (default: dir arg basename, or "faststack-app")
2. select   flavor                6 options with one-line descriptions
3. select   styling               only for react flavors: tailwind* / stylex / none
4. multiselect extras             filtered by appliesTo, defaults pre-checked,
                                  grouped by category in the UI
5. confirm  git init?             default yes
6. confirm  install dependencies? default yes
7. spinner  scaffold → merge → install → post-install steps → done
8. outro    next steps: cd, bun run dev, deploy notes
```

CLI flags for CI and non-interactive use:

```
faststack [dir] [--name <display name>]
  [--flavor web|fullstack|fullstack-alchemy|static|cli|go]
  [--styling tailwind|stylex|none] [--extras a,b,c | --no-extras]
  [--yes/-y] [--no-install] [--no-git] [--force]
```

Rules:
- Never overwrite a non-empty target directory. Error and exit, unless `--force`.
- `--yes` accepts every default and never prompts. Missing required input with no
  default (dir) is an error.
- Non-TTY stdout automatically behaves like `--yes` with defaults for anything
  not provided by flags. Never crash on missing TTY.
- Every prompt answer maps to a flag; nothing is interactive-only.

## 3. Repo layout and ownership

```
faststack/
  SPEC.md                       this file (lead owns)
  README.md                     user-facing docs (lead owns, devs contribute sections)
  package.json                  bun workspace root: packages/*
  packages/
    cli/                        npm package "faststack", bin faststack       [SYSTEMS]
    create/                     npm package "create-faststack", thin alias   [SYSTEMS]
  templates/
    web/                        vite+ React SPA on CF static assets          [FRONTEND]
    fullstack/                  web + CF worker, /api, Durable Objects       [FRONTEND]
    static/                     astro static on CF assets                    [FRONTEND]
    cli/                        bun TypeScript CLI with binary build         [SYSTEMS]
    go/                         golang cmd/internal layout                   [SYSTEMS]
    fullstack-alchemy/          alchemy + effect v4 variant of fullstack     [SYSTEMS]
    extras/
      redact/                   [FRONTEND]   react-compiler/   [FRONTEND]
      tailwind/                 [FRONTEND]   stylex/           [FRONTEND]
      agentation/               [FRONTEND]   react-doctor/     [FRONTEND]
      playwright/               [FRONTEND]   size-budget/      [FRONTEND]
      hk/                       [SYSTEMS]    knip/             [SYSTEMS]
      skills/                   [SYSTEMS]    bubbletea/        [SYSTEMS]
  tests/
    fixtures/                   minimal fixture templates for engine tests   [SYSTEMS]
    e2e/                        scaffold matrix verification                 [QA, later]
```

Ownership is exclusive per directory. If you need a change in another owner's
directory, note it in your final report instead of editing.

Worktrees (already created):

- `projects/faststack`        main integration, lead only
- `projects/faststack-cli`    branch `cli-core`     — Systems & Backend Dev
- `projects/faststack-web`    branch `web-templates` — Frontend & UI Dev

## 4. Template engine contract

### 4.1 Directory shape

Every flavor and extra is a directory:

```
templates/<name>/
  template.json         manifest (required)
  files/                payload copied into the project (required, may be sparse)
```

### 4.2 Manifest schema (`template.json`)

```jsonc
{
  "schema": 1,
  "name": "redact",              // dir name, kebab-case
  "kind": "flavor" | "extra" | "styling",
  "label": "TanStack Redact",    // shown in TUI
  "description": "Smaller React runtime in the browser",

  // extras + styling only:
  "appliesTo": ["web", "fullstack", "fullstack-alchemy"],
  "default": true,               // pre-checked in the TUI

  // optional:
  "conflicts": ["stylex"],       // mutually exclusive (styling handled by group)
  "group": "Quality",             // optional multiselect group label
  "postInstall": [
    { "cmd": "bun", "args": ["x", "skills", "add", "tmih06/skills"], "when": "install" }
  ],
  "notes": ["run `bun run doctor` after first dev start"]  // printed in outro
}
```

The CLI discovers flavors and extras by scanning `templates/` at runtime from the
installed package payload. No hardcoded list in CLI code. Ordering in the TUI:
flavors in fixed order from section 5, extras alphabetically within their group.

### 4.3 File processing rules

1. **Copy order**: flavor `files/` first, then each selected extra in
   alphabetical order, then the styling choice. Later files overwrite earlier
   ones on path conflict. Overwrite of a base file by an extra should be avoided
   by template authors; prefer conditional blocks.
2. **Tokens**: `{{PROJECT_NAME}}` (display name) and `{{PROJECT_SLUG}}`
   (kebab-case, used in package.json name, wrangler name) are substituted in all
   text files. `{{PROJECT_SLUG}}` is also substituted in relative file and
   directory names, which enables layouts such as `cmd/<slug>/main.go`.
   Binary files (`.png .jpg .jpeg .gif .ico .webp .woff .woff2 .ttf .otf
   .avif .mp4 .webm .pdf`) are copied raw with no processing.
3. **Conditional blocks**: in text files, lines between `{{#if <extra>}}` and
   `{{/if}}` are kept only when that extra/choice is selected; `{{#unless <x>}}`
   inverts. Nesting is not supported. The markers themselves are always stripped.
   Conditionals may test extra names, styling choices (`styling-tailwind` etc.),
   and flavor names.
   - Do NOT use conditionals inside JSON files that must stay valid in all
     branches (trailing-comma traps). `package.json` is never copied raw anyway.
4. **package.json deep merge**: any `package.json` inside `files/` is parsed and
   deep-merged onto the flavor's base instead of copied. Merge rules: objects
   merge recursively (later wins on scalar conflict), arrays replace, scripts and
   dependencies merge key-wise. Token substitution happens before parsing.
5. **Executable bit**: files ending in `.sh` and files under `bin/` are copied
   with mode 755.
6. **Rename rules**: a file named `_gitignore` is written as `.gitignore`,
   `_npmrc` as `.npmrc` (npm packaging eats dotfiles otherwise).

### 4.4 Post-install

After file copy: `git init` (if selected) → dependency install when selected
(`bun install` for package.json projects, `go mod tidy` for Go projects) →
each selected extra's `postInstall` entries in order. `when: "install"` (the
default) runs only when install was selected; `when: "always"` also runs with
`--no-install`. Failures in postInstall warn but do not fail the scaffold; they
are collected into the outro notes.

## 5. Registry: flavors

| flavor | label | description |
|---|---|---|
| web | Web SPA | Vite+ React SPA on Cloudflare static assets |
| fullstack | Fullstack (Cloudflare) | Web SPA + Worker API at /api, Durable Objects, classic wrangler |
| fullstack-alchemy | Fullstack (Alchemy) | Same shape, infra as typed Effect code with alchemy |
| static | Static site (Astro) | Astro static site on Cloudflare assets |
| cli | CLI (Bun) | TypeScript CLI, single-binary build |
| go | Go CLI | Go cmd/internal layout, optional bubbletea TUI |

### 5.1 `web` — the reference flavor (React canon)

Direct lift from the user's proven repos (uilab, eng) plus the performance
recipe. Contents:

- vite+ (`vite-plus`) as the toolchain: `vp dev`, `vp check`, `vp build`,
  `vp test`. Single `vite.config.ts` holding lint, fmt, test config and plugins.
- React 19.x, strict TypeScript 7.x, `type: module`.
- **TanStack Router** with `router-plugin` for file-based routes,
  `autoCodeSplitting: true`. Router defaults: `defaultPreload: "intent"`,
  `defaultPreloadDelay: 50`, `defaultPreloadStaleTime: 0`. A tiny two-route demo
  (index + about) demonstrating a route loader that starts a critical query.
- **TanStack Query**: one `QueryClient`, one `queryOptions` factory per resource,
  `useSuspenseQuery` in components, loaders `await queryClient.query(options)`.
- Plugin order in vite.config.ts (matters, do not reorder):
  router(autoCodeSplitting) → stylex if chosen → react() → react-compiler babel
  preset if chosen → redact() if chosen.
- `wrangler.jsonc`: assets-only deploy, `not_found_handling:
  "single-page-application"`, observability on. `deploy` script:
  `vp build && wrangler deploy`.
- Lint canon: `@cloudflare/oxlint-config` extended in the vite+ config,
  `options: { typeAware: true, typeCheck: true }`, jsx-a11y error ruleset copied
  from uilab. PLUS the vendored anti-slop jsPlugin (see 7.2).
- Fmt canon (in vite+ config): `semi: true, singleQuote: false,
  trailingComma: "all", printWidth: 90, sortPackageJson: false`; when tailwind is
  selected add `sortTailwindcss: { stylesheet: "./src/globals.css", functions:
  ["cn", "clsx"] }` via conditional block.
- Scripts canon: `dev`, `build`, `check` (`vp check`), `fmt` (`vp fmt`),
  `test` (`vp test` or `bun test` where vitest is unused), `typecheck`
  (`tsc --noEmit`), `deploy`, `ci` = check + test + build.
- `.gitignore`: node_modules, dist, .wrangler, .alchemy, coverage, *.tsbuildinfo.
- README with the generated project's own commands.

### 5.2 `fullstack` — web + worker

Everything in `web`, plus the eng pattern:

- `worker/index.ts` with a typed `Env`, `/api/*` routes, one example Durable
  Object with SQLite storage class + migration entry.
- `@cloudflare/vite-plugin`, `cloudflare({ viteEnvironment: { name: "worker" }
  })` in plugins, `shared/` folder for types shared between client and worker.
- `wrangler.jsonc`: `main: "worker/index.ts"`, assets with `run_worker_first:
  ["/api/*"]`, DO binding + `new_sqlite_classes` migration.
- `build-types` script: `tsc && tsc -p worker/tsconfig.json`.

### 5.3 `fullstack-alchemy` — research-driven variant

Same app shape as `fullstack` but infrastructure expressed with alchemy +
effect v4: `alchemy.run.ts` Stack, `Cloudflare.state()` or local state, worker
and resources declared as typed Effect code, `alchemy deploy/dev/plan` scripts.
The generated project must still pass the same check/build contract.
Systems: research alchemy.run docs first; the exact API is young, verify against
real package versions and pin what you use. If alchemy cannot produce a passing
project in reasonable effort, report back with what blocked it instead of
shipping a broken template.

### 5.4 `static` — astro

- Astro 7 static output (no adapter needed for static), `wrangler.jsonc` assets
  pointing at `./dist`, `not_found_handling: "404-page"`.
- Same lint/fmt canon adapted (oxlint astro support permitting; where oxlint
  cannot parse `.astro`, ignorePatterns them and lint only TS).
- Minimal content collection demo page so the pattern is visible.

### 5.5 `cli` — bun TypeScript CLI

Direct lift of omp-broker patterns:

- `src/cli.ts` entry with a small arg-parsing core (no heavy dep; node:util
  parseArgs), `bin` in package.json, example subcommand with tests.
- vite+ for check/fmt, `vp pack` or `bun build --compile` for single-binary
  output in `build`, `docker:build` optional extra file.
- `engines: { bun: ">=1.4.4" }`.

### 5.6 `go` — golang layout

- `cmd/<slug>/main.go`, `internal/` package layout, `Makefile` with `fmt`,
  `fmt-check` (gofmt), `lint` (go vet), `test`, `build` targets.
- `go.mod` with the project slug as module path placeholder, Go 1.24+ directive
  matching the user's current toolchain.
- `ARCHITECTURE.md` / `AGENTS.md` skeleton docs (user's repo habit).
- NOT a bun project: extras applying to JS are filtered out by `appliesTo`.

## 6. Registry: extras and styling

| extra | appliesTo | default | what it wires |
|---|---|---|---|
| redact | web, fullstack, fullstack-alchemy | ON | `@tanstack/redact` vite plugin, browser-only renderer; removing it is the React-DOM fallback switch |
| react-compiler | web, fullstack, fullstack-alchemy | ON | babel reactCompilerPreset in the react() pipeline |
| tailwind (styling) | web, fullstack, fullstack-alchemy, static | ON | tailwindcss 4 + @tailwindcss/vite or astro integration, globals.css, cn util |
| stylex (styling) | web, fullstack, fullstack-alchemy | off | StyleX 0.19.x, runtimeInjection disabled, extracted CSS |
| agentation | react flavors | ON | dev-only `<Agentation />` mount, devDep, note about MCP |
| react-doctor | react flavors | ON | devDep + `doctor` script + CI scan-on-PR workflow note |
| playwright | react flavors, static | OFF | @playwright/test, one cold-entry smoke spec, `test:e2e` script |
| size-budget | web, fullstack, static | ON | `scripts/size-budget.ts` reading the vite manifest for vite+ flavors, fails CI over budgets: 150 kB total cold-entry JS, 50 kB route startup JS, 20 kB first-view CSS — all measured as brotli bytes. Wired into `ci` script. Astro 7 static builds do not emit a Vite manifest, so static uses the same script with an emitted-CSS scan fallback (zero JS budgets) |
| knip | all TS flavors | OFF | knip config + `deadcode` script |
| hk | ALL flavors incl. go | ON | hk git hooks: pre-commit runs the project check-fast path (fmt-check + lint on changed), `hk install` postInstall |
| skills | ALL flavors | ON | postInstall `bun x skills add tmih06/skills` (never fails scaffold) |
| bubbletea | go | OFF | bubbletea v2 + lipgloss example TUI in cmd |

Styling is a select-one group for react flavors (tailwind default). `none`
removes both. Static(astro) only offers tailwind/none.

## 7. Cross-cutting canon

### 7.1 Versions

Pin major versions as in the user's repos: react ^19.3, typescript ~7.0,
vite-plus ^1.9, tailwindcss ^4.3, wrangler ^4.x, oxlint/oxfmt via vite+.
Use `^` ranges inside generated projects except where the user pins exact
(agentation, react-doctor style dev tooling may pin exact). The CLI package
itself pins dependencies exactly.

### 7.2 Anti-slop lint hybrid

Every TS flavor vendors the anti-slop oxlint plugin:

- Copy the plugin into `tools/oxlint/anti-slop/` of the generated project
  (vendored, owned by the generated project — per upstream intent). Source:
  github.com/dmmulroy/anti-slop — vendor the generic rule set.
- vite+ lint config: `extends: [cloudflare]` from `@cloudflare/oxlint-config`,
  `jsPlugins: [{ name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" }]`,
  all generic anti-slop rules as errors, direct devDependency `@oxlint/plugins` pinned exactly to the vite+-compatible version, ignorePatterns cover `tools/oxlint/**`,
  agent dirs (`.agents/**` etc.), dist/build outputs.
- Effect flavors additionally enable the anti-slop effect rule group if present.

### 7.3 Tokens

`{{PROJECT_NAME}}` = human name as typed. `{{PROJECT_SLUG}}` = kebab-case of it,
validated `/^[a-z0-9][a-z0-9-]*$/`; auto-fix and tell the user.

### 7.4 The faststack repo itself

- Root `package.json` IS the published `faststack` package: `bin` pointing at
  the built CLI, `files: ["dist", "templates"]`, and a `prepare` script that
  builds, so git-based installs self-build. Dependencies pinned exactly,
  minimal. `@clack/prompts` is the approved TUI lib.
- CLI source in `src/`, TypeScript, built with tsdown to a single ESM file in
  `dist/` with `#!/usr/bin/env node` shebang. Runs on Node >= 20 and Bun;
  no Bun-only APIs.
- Templates ship INSIDE the package since they live at repo root. No runtime
  network fetch of templates. CLI resolves `templates/` relative to its own
  package root, with dev-mode override `FASTSTACK_TEMPLATES_DIR` for repo
  development.
- `packages/create/` is a one-file alias package depending on `faststack`,
  bin re-exporting it, so `npm create faststack` works. Own package.json,
  published separately, NOT a workspace member. There is no bun workspace.
- Distribution channels, in order of preference:
  1. npm publish as `create-faststack`: `npm create faststack` / `npx create-faststack` / `bunx create-faststack`. The bare `faststack` npm name is taken by an abandoned unrelated package, so the create-* name IS the canonical package.
  2. `npx github:tmih06/faststack` — works because root package + prepare
     self-builds. Available the moment the first working version is pushed.
  3. GitHub Release tarball fallback: `npx <tarball-url>`, needs no npm account.

## 8. Verification contract

Nothing is done until these pass:

1. CLI unit level: token substitution, conditional blocks, package.json merge,
   conflict overwrite order — fixture-driven tests in `tests/fixtures`.
2. CLI runs on **both** `node` and `bun`: `--yes` non-interactive scaffold of
   every flavor into a temp dir succeeds.
3. Every generated project (default extras): `bun install` succeeds,
   its `check` passes clean, `build` succeeds, `test` passes.
4. Matrix spot-checks (QA phase): web×stylex, web×no-redact, fullstack default,
   static default, cli default, go default.
5. `npm pack` produces a tarball; `npx <tarball>` scaffolds correctly. This is
   the publishing rehearsal — actual npm publish is a later user decision.

## 9. Out of scope for v1

- npm publishing automation, release CI for faststack itself
- template updates/migrations of existing projects
- monorepo flavor, vue/svelte variants
- runtime fetching of remote templates
