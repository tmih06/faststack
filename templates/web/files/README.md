# {{PROJECT_NAME}}

A faststack React SPA: Vite+, TanStack Router, TanStack Query, strict linting,
and a Cloudflare Workers static-assets deploy target.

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

Cloudflare serves `dist/` as static assets with single-page-application fallback.
Set the Cloudflare account context with `CLOUDFLARE_ACCOUNT_ID` or login through
`wrangler`, then run `bun run deploy`.
