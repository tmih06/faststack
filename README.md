# faststack

Interactive scaffolding CLI for a fast, modern, bun-first stack.

```bash
npx faststack
```

Pick a flavor, pick your extras, get a project that passes its own checks
on the first run. See [SPEC.md](SPEC.md) for the full design.

## Flavors

- **web** — Vite+ React SPA on Cloudflare static assets
- **fullstack** — web + Cloudflare Worker API and Durable Objects
- **fullstack-alchemy** — same shape, typed infra with alchemy + effect v4
- **static** — Astro static site on Cloudflare
- **cli** — TypeScript CLI with single-binary build
- **go** — Go cmd/internal layout

## Status

Early development. Not yet published to npm.
