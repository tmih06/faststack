import { describe, expect, test } from "vite-plus/test";

import { launchStatusQueryOptions, preloadingGuideQueryOptions } from "./queries";

describe("query factories", () => {
  test("query keys are stable worker API cache contracts", () => {
    expect(launchStatusQueryOptions.queryKey).toEqual(["launch-status"]);
    expect(preloadingGuideQueryOptions.queryKey).toEqual(["preloading-guide"]);
  });

  test("query functions are shared between loaders and suspense components", () => {
    expect(launchStatusQueryOptions.queryFn).toBeTypeOf("function");
    expect(preloadingGuideQueryOptions.queryFn).toBeTypeOf("function");
  });
});
