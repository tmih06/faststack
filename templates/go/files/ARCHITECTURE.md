# Architecture

## Layout

- `cmd/{{PROJECT_SLUG}}/` owns process startup and exit codes.
- `internal/app/` owns command behavior and validation.
- `internal/` is private to this module by Go's package rules.

Keep I/O at the command boundary and business rules in testable internal
packages.
