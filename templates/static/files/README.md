# {{PROJECT_NAME}}

A faststack static site: Astro 7, typed content collections, strict TypeScript
tooling, and a Cloudflare Workers static-assets deploy target.

## Commands

```bash
bun install
bun run dev
bun run check
bun run test
bun run build
bun run deploy
```

`bun run ci` runs check, test, and build. The demo content is loaded through a
typed Astro collection so the content-layer pattern is visible from the first run.

## Deploy

Cloudflare serves `dist/` as static assets with the generated `404.html` page for
missing paths. Set the Cloudflare account context with `CLOUDFLARE_ACCOUNT_ID` or
login through `wrangler`, then run `bun run deploy`.
