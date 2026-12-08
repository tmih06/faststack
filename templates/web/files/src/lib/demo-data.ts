export type CheckStatus = "ready" | "watch";

export interface StatusCheck {
  id: string;
  label: string;
  status: CheckStatus;
  value: string;
  detail: string;
}

export interface LaunchStatus {
  generatedAt: string;
  nextStep: string;
  checks: Array<StatusCheck>;
}

export interface PreloadingStep {
  title: string;
  detail: string;
}

export interface PreloadingGuide {
  kicker: string;
  title: string;
  summary: string;
  steps: Array<PreloadingStep>;
}

function delay(milliseconds: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export async function loadLaunchStatus(): Promise<LaunchStatus> {
  await delay(120);

  return {
    generatedAt: new Date().toISOString(),
    nextStep: "run bun run check, then deploy the dist asset bundle",
    checks: [
      {
        id: "critical-query",
        label: "critical query",
        status: "ready",
        value: "before render",
        detail:
          "The route loader awaited the same query options this component subscribes to.",
      },
      {
        id: "route-code",
        label: "route code",
        status: "ready",
        value: "split",
        detail:
          "TanStack Router's autoCodeSplitting keeps the second route out of the cold entry.",
      },
      {
        id: "asset-target",
        label: "asset target",
        status: "watch",
        value: "Cloudflare",
        detail:
          "Deploy after the first production build; static assets use SPA fallback routing.",
      },
    ],
  };
}

export async function loadPreloadingGuide(): Promise<PreloadingGuide> {
  await delay(90);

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
