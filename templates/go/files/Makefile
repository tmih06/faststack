BINARY ?= bin/{{PROJECT_SLUG}}

.PHONY: fmt fmt-check lint test build ci

fmt:
	gofmt -w cmd internal

fmt-check:
	@test -z "$$(gofmt -l cmd internal)" || (gofmt -l cmd internal; exit 1)

lint:
	go vet ./...

test:
	go test ./...

build:
	mkdir -p bin
	go build -o $(BINARY) ./cmd/{{PROJECT_SLUG}}

ci: fmt-check lint test build
