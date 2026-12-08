# {{PROJECT_NAME}}

A faststack fullstack React app: Vite+, TanStack Router, TanStack Query,
a Cloudflare Worker API at `/api/*`, and a SQLite-backed Durable Object.

## Commands

```bash
bun install
bun run dev
bun run check
bun run test
bun run build
bun run deploy
```

`bun run ci` runs check, test, and build. The demo is intentionally small but real:
the index route loader starts the critical query, components subscribe through
`useSuspenseQuery`, and navigation intent preloads the about route before a click.

## Deploy

Cloudflare runs `worker/index.ts` first for `/api/*` and serves the built SPA
from static assets otherwise. `VISIT_COUNTER` is a SQLite-backed Durable Object
with a `new_sqlite_classes` migration. Set the Cloudflare account context with
`CLOUDFLARE_ACCOUNT_ID` or login through `wrangler`, then run `bun run deploy`.
