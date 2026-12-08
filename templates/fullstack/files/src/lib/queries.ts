import { queryOptions } from "@tanstack/react-query";

import { loadLaunchStatus, loadPreloadingGuide } from "./api";

export const launchStatusQueryOptions = queryOptions({
  queryKey: ["launch-status"],
  queryFn: loadLaunchStatus,
  staleTime: 30_000,
});

export const preloadingGuideQueryOptions = queryOptions({
  queryKey: ["preloading-guide"],
  queryFn: loadPreloadingGuide,
  staleTime: 30_000,
});
