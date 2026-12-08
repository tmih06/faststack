# faststack

Interactive scaffolding CLI for a fast, modern, bun-first stack.
Pick a flavor, pick your extras, get a project that passes its own checks
on the first run.

```bash
npx create-faststack
```

Also works with `npm create faststack`, `bunx faststack`, or straight from
the repo with `npx github:tmih06/faststack`.

## What you get

An interactive TUI walks you through four choices:

1. **Project name** — becomes the directory, package name, and deploy target
2. **Flavor** — the shape of the project (table below)
3. **Styling** — Tailwind, StyleX, or none (React flavors)
4. **Extras** — multi-select with sane defaults pre-checked

Then it scaffolds, installs, wires git hooks, and prints your next steps.
Every generated project is linted, formatted, typed, and tested out of the box.

## Flavors

| flavor | what it is |
| --- | --- |
| `web` | Vite+ React SPA on Cloudflare static assets. TanStack Router with intent preloading, TanStack Query, strict TS |
| `fullstack` | `web` plus a Cloudflare Worker API at `/api` with a Durable Object example, classic wrangler config |
| `fullstack-alchemy` | Same shape, but infrastructure as typed Effect code with alchemy |
| `static` | Astro static site on Cloudflare assets |
| `cli` | Bun TypeScript CLI with tests and a single-binary build |
| `go` | Go `cmd`/`internal` layout with Makefile quality gates, optional bubbletea TUI |

## Extras

| extra | default | what it wires |
| --- | --- | --- |
| redact | on | TanStack Redact: a smaller React runtime in the browser, no code changes |
| react-compiler | on | React Compiler in the build pipeline |
| agentation | on | click-to-annotate visual feedback for coding agents, dev only |
| react-doctor | on | deterministic React health checks, `bun run doctor` |
| size-budget | on | CI fails when brotli byte budgets for first-load JS/CSS blow up |
| hk | on | git hooks that run the fast checks before every commit |
| skills | on | installs the `tmih06/skills` agent skills pack |
| tailwind / stylex | tailwind | styling, mutually exclusive |
| playwright | off | browser end-to-end smoke test |
| knip | off | dead code detection |
| bubbletea | off | Go TUI scaffold (go flavor) |

## Non-interactive use

```bash
npx create-faststack my-app --flavor web --yes
npx create-faststack my-app --flavor fullstack --styling stylex --extras redact,hk --no-install
```

Every prompt has a matching flag. `--yes` accepts all defaults, which makes
the CLI CI-friendly. The CLI never overwrites a non-empty directory unless
`--force`.

## Requirements

- To run the CLI: Node.js >= 20 or Bun (nothing else)
- Generated projects: Bun for TypeScript flavors, Go 1.24+ for the go flavor,
  and a Cloudflare account only when you actually deploy

## Extending faststack

Templates are data, not code. To add or change the stack:

- **New flavor**: add `templates/<name>/` with a `template.json` manifest and
  a `files/` payload. It shows up in the TUI automatically.
- **New extra**: add `templates/extras/<name>/` the same way, with `appliesTo`
  in its manifest. Files overlay the flavor; `package.json` fragments deep-merge.
- **Change the stack**: edit the template files directly. `{{PROJECT_NAME}}`
  and `{{PROJECT_SLUG}}` are substituted everywhere, and
  `{{#if extra-name}}...{{/if}}` blocks include sections conditionally.

No CLI changes needed for any of these. See [SPEC.md](SPEC.md) for the full
engine contract.

## Development

```bash
git clone https://github.com/tmih06/faststack
cd faststack
bun install
bun run build     # builds the CLI into dist/
bun test          # engine fixture tests
```

`FASTSTACK_TEMPLATES_DIR` overrides template resolution during development.

## Status

Early development. Pre-1.0: flavors and extras may change without notice.

## License

MIT
