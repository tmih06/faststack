module {{PROJECT_SLUG}}

go 1.24
{{#if bubbletea}}

require (
	charm.land/bubbletea/v2 v2.2.0
	charm.land/lipgloss/v2 v2.1.1
)
{{/if}}
