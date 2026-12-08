import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/bin.ts"],
  format: ["esm"],
  platform: "node",
  target: "node20",
  outDir: "dist",
  clean: true,
  minify: false,
  sourcemap: false,
  deps: {
    neverBundle: ["@clack/prompts"],
  },
  fixedExtension: false,
  banner: {
    js: "#!/usr/bin/env node",
  },
});
