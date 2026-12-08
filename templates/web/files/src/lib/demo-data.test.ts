import { describe, expect, test } from "vite-plus/test";

import { loadLaunchStatus, loadPreloadingGuide } from "./demo-data";
import { launchStatusQueryOptions, preloadingGuideQueryOptions } from "./queries";

describe("demo data", () => {
  test("the critical launch query returns visible checks", async () => {
    const status = await loadLaunchStatus();

    expect(status.checks.length).toBe(3);
    expect(status.checks.every((check) => check.detail.length > 20)).toBe(true);
    expect(status.nextStep).toContain("bun run check");
  });

  test("the preloading guide explains the navigation lifecycle", async () => {
    const guide = await loadPreloadingGuide();

    expect(guide.steps.map((step) => step.title)).toHaveLength(3);
    expect(guide.summary).toContain("50 ms");
  });

  test("query keys are stable cache contracts", () => {
    expect(launchStatusQueryOptions.queryKey).toEqual(["launch-status"]);
    expect(preloadingGuideQueryOptions.queryKey).toEqual(["preloading-guide"]);
  });
});
