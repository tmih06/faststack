package main

import (
	"fmt"
	"os"

	"{{PROJECT_SLUG}}/internal/app"
{{#if bubbletea}}
	"{{PROJECT_SLUG}}/internal/tui"
{{/if}}
)

func main() {
{{#if bubbletea}}
	if len(os.Args) == 1 {
		if err := tui.Run(); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}

{{/if}}
	if err := app.Run(os.Args[1:], os.Stdout); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
