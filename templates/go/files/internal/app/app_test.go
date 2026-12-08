package app

import (
	"bytes"
	"strings"
	"testing"
)

func runForTest(t *testing.T, args ...string) string {
	t.Helper()
	var out bytes.Buffer
	if err := Run(args, &out); err != nil {
		t.Fatalf("Run returned an error: %v", err)
	}
	return out.String()
}

func TestHello(t *testing.T) {
	got := runForTest(t, "hello", "faststack")
	if got != "Hello, faststack!\n" {
		t.Fatalf("unexpected greeting %q", got)
	}
}

func TestVersion(t *testing.T) {
	got := runForTest(t, "version")
	if strings.TrimSpace(got) != version {
		t.Fatalf("unexpected version %q", got)
	}
}

func TestHelloRejectsExtraNames(t *testing.T) {
	var out bytes.Buffer
	if err := Run([]string{"hello", "one", "two"}, &out); err == nil {
		t.Fatal("expected an error")
	}
}
