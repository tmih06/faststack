import { DurableObject } from "cloudflare:workers";

import type { LaunchStatus, PreloadingGuide } from "../shared/launch";

interface Env {
  ASSETS: Fetcher;
  VISIT_COUNTER: DurableObjectNamespace<VisitCounter>;
}

type CounterRow = {
  total: number;
  [key: string]: ArrayBuffer | number | string | null;
};

function json<T>(data: T, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export class VisitCounter extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, total INTEGER NOT NULL)",
    );
  }

  fetch(): Response {
    this.ctx.storage.sql.exec(
      "INSERT INTO visits (id, total) VALUES (?, ?) " +
        "ON CONFLICT(id) DO UPDATE SET total = total + ?",
      "site",
      1,
      1,
    );

    const row = this.ctx.storage.sql
      .exec<CounterRow>("SELECT total FROM visits WHERE id = ?", "site")
      .one();

    return new Response(String(row.total), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function readVisitCount(env: Env): Promise<number> {
  const id = env.VISIT_COUNTER.idFromName("site");
  const counter = env.VISIT_COUNTER.get(id);
  const response = await counter.fetch("https://visit-counter.internal/");

  return Number(await response.text());
}

function preloadingGuide(): PreloadingGuide {
  return {
    kicker: "Intent preloading",
    title: "Navigation starts before the click.",
    summary:
      "The router watches pointer and focus intent. After a 50 ms settle delay it runs the destination loader, and Query owns the resulting cache freshness.",
    steps: [
      {
        title: "1. Intent is detected",
        detail: "Hovering or focusing a link marks the matching route for preloading.",
      },
      {
        title: "2. The loader coordinates",
        detail:
          "The loader starts the route query without waiting for the component to mount.",
      },
      {
        title: "3. The component subscribes",
        detail:
          "useSuspenseQuery reads the same query key, so the page renders with cached data.",
      },
    ],
  };
}

async function launchStatus(env: Env): Promise<LaunchStatus> {
  return {
    generatedAt: new Date().toISOString(),
    visits: await readVisitCount(env),
    nextStep: "run bun run check, then deploy the worker and asset bundle",
    checks: [
      {
        id: "critical-query",
        label: "critical query",
        status: "ready",
        value: "before render",
        detail:
          "The route loader awaited the same worker-backed query this component subscribes to.",
      },
      {
        id: "worker-api",
        label: "worker api",
        status: "ready",
        value: "/api/*",
        detail:
          "Cloudflare runs the Worker first for API paths while static assets serve the SPA.",
      },
      {
        id: "durable-object",
        label: "durable object",
        status: "watch",
        value: "sqlite",
        detail:
          "A SQLite-backed VisitCounter migration is declared and increments on each status read.",
      },
    ],
  };
}

export default {
  async fetch(request, env): Promise<Response> {
    const pathname = new URL(request.url).pathname;

    if (pathname === "/api/launch-status") {
      return json(await launchStatus(env));
    }

    if (pathname === "/api/preloading-guide") {
      return json(preloadingGuide());
    }

    if (pathname.startsWith("/api/")) {
      return json({ error: "Unknown API route" }, 404);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
