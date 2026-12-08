# AGENTS.md

## Project context

This is a bun-first TypeScript CLI. Keep argument validation at the CLI boundary
and business logic in small, testable modules.

## Verification

Run `bun run check` and `bun run test` before committing. Run `bun run build`
when the binary entry or dependency graph changes.
