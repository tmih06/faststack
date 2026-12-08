import type { LaunchStatus, PreloadingGuide } from "../../shared/launch";

async function readWorkerJson<T>(path: string): Promise<T> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Worker request failed with ${response.status} for ${path}`);
  }

  // SAFETY: worker/index.ts and shared/launch.ts are owned by this template and share this response contract.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the Worker response contract is owned by this template
  return (await response.json()) as T;
}

export function loadLaunchStatus(): Promise<LaunchStatus> {
  return readWorkerJson<LaunchStatus>("/api/launch-status");
}

export function loadPreloadingGuide(): Promise<PreloadingGuide> {
  return readWorkerJson<PreloadingGuide>("/api/preloading-guide");
}
