package app

import (
	"fmt"
	"io"
)

const version = "0.1.0"

func Run(args []string, out io.Writer) error {
	if len(args) == 0 {
		printUsage(out)
		return nil
	}

	switch args[0] {
	case "hello":
		return hello(args[1:], out)
	case "version":
		_, err := fmt.Fprintln(out, version)
		return err
	case "help", "--help", "-h":
		printUsage(out)
		return nil
	default:
		return fmt.Errorf("unknown command %q", args[0])
	}
}

func hello(args []string, out io.Writer) error {
	if len(args) > 1 {
		return fmt.Errorf("hello accepts at most one name")
	}

	name := "world"
	if len(args) == 1 && args[0] != "" {
		name = args[0]
	}

	_, err := fmt.Fprintf(out, "Hello, %s!\n", name)
	return err
}

func printUsage(out io.Writer) {
	_, _ = fmt.Fprint(out, `{{PROJECT_SLUG}} — example Go command line interface

USAGE
  {{PROJECT_SLUG}} <command> [options]

COMMANDS
  hello [name]   Print a greeting
  version        Print the version
`)
}
