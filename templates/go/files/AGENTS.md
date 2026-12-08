# AGENTS.md

## Project context

This is a Go CLI. Keep command parsing and output in `internal/app`; keep
`cmd/{{PROJECT_SLUG}}` thin.

## Verification

Run `make fmt-check`, `make lint`, and `make test` before committing. Run
`make build` when command startup or dependencies change.
