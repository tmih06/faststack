package tui

import (
	"fmt"
	"strings"

	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"
)

var (
	titleStyle    = lipgloss.NewStyle().Bold(true)
	cursorStyle   = lipgloss.NewStyle().Foreground(lipgloss.Color("212"))
	selectedStyle = lipgloss.NewStyle().Foreground(lipgloss.Color("79"))
)

type model struct {
	cursor   int
	choices  []string
	selected map[int]struct{}
}

func initialModel() model {
	return model{
		choices: []string{
			"Ship a small CLI",
			"Keep internal packages focused",
			"Verify before committing",
		},
		selected: make(map[int]struct{}),
	}
}

func (m model) Init() tea.Cmd {
	return nil
}

func (m model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.KeyPressMsg:
		switch msg.String() {
		case "ctrl+c", "q":
			return m, tea.Quit
		case "up", "k":
			if m.cursor > 0 {
				m.cursor--
			}
		case "down", "j":
			if m.cursor < len(m.choices)-1 {
				m.cursor++
			}
		case "enter", "space":
			if _, ok := m.selected[m.cursor]; ok {
				delete(m.selected, m.cursor)
			} else {
				m.selected[m.cursor] = struct{}{}
			}
		}
	}

	return m, nil
}

func (m model) View() tea.View {
	var body strings.Builder
	body.WriteString(titleStyle.Render("{{PROJECT_NAME}} checklist"))
	body.WriteString("\n\n")

	for index, choice := range m.choices {
		cursor := " "
		if m.cursor == index {
			cursor = cursorStyle.Render(">")
		}

		checked := " "
		if _, ok := m.selected[index]; ok {
			checked = selectedStyle.Render("x")
		}

		body.WriteString(fmt.Sprintf("%s [%s] %s\n", cursor, checked, choice))
	}

	body.WriteString("\nPress q to quit.\n")
	view := tea.NewView(body.String())
	view.WindowTitle = "{{PROJECT_NAME}}"
	return view
}

func Run() error {
	_, err := tea.NewProgram(initialModel()).Run()
	return err
}
