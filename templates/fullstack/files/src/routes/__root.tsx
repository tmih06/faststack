import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
{{#if agentation}}
import { Agentation } from "agentation";
{{/if}}

import { classes } from "../lib/app-styles";

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className={classes.shell}>
      <header className={classes.header}>
        <Link to="/" className={classes.brand} aria-label="{{PROJECT_NAME}} overview">
          {{PROJECT_NAME}}
        </Link>
        <nav className={classes.nav} aria-label="Primary navigation">
          <Link to="/" className={classes.navLink} activeOptions={{ exact: true }}>
            Overview
          </Link>
          <Link to="/about" className={classes.navLink}>
            Preloading
          </Link>
        </nav>
      </header>
      <main className={classes.main}>
        <Outlet />
      </main>
      <footer className={classes.footer}>
        Hover or focus a nav link for 50 ms: the next route loader starts before the
        click.
      </footer>
{{#if agentation}}
      {import.meta.env.DEV ? <Agentation endpoint="http://localhost:4747" /> : null}
{{/if}}
    </div>
  );
}
