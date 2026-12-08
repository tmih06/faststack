import type { KnipConfig } from "knip";

const config = {
  project: ["src/**/*", "tests/**/*", "worker/**/*"],
} satisfies KnipConfig;

export default config;
