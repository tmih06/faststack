import cloudflare from "@cloudflare/oxlint-config";
import { cloudflare as cloudflareVite } from "@cloudflare/vite-plugin";
{{#if react-compiler}}
import babel from "@rolldown/plugin-babel";
{{/if}}
{{#if redact}}
import { redact } from "@tanstack/redact/vite";
{{/if}}
import { tanstackRouter } from "@tanstack/router-plugin/vite";
{{#if styling-tailwind}}
import tailwindcss from "@tailwindcss/vite";
{{/if}}
{{#if styling-stylex}}
import stylex from "@stylexjs/unplugin";
{{/if}}
import react from "@vitejs/plugin-react";
{{#if react-compiler}}
import { reactCompilerPreset } from "@vitejs/plugin-react";
{{/if}}
import { configDefaults, defineConfig, lazyPlugins } from "vite-plus";
import type { PluginOption } from "vite-plus";

export default defineConfig({
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      ".agents/**",
      ".claude/**",
      ".codex/**",
      ".cursor/**",
      ".gemini/**",
      ".opencode/**",
      ".pi/**",
      ".roo/**",
      ".windsurf/**",
      "coverage/**",
      "dist/**",
      "src/routeTree.gen.ts",
      "tools/oxlint/**",
    ],
    jsPlugins: [
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
      { name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" },
    ],
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["scripts/**", "vite.config.ts"],
        rules: {
          "no-console": "off",
        },
      },
    ],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "@typescript-eslint/await-thenable": "error",
      "oxc/no-accumulating-spread": "error",
      "anti-slop/no-array-filter-map": "error",
      "anti-slop/no-reduce-accumulator-copy": "error",
      "anti-slop/no-chained-type-assertions": "error",
      "anti-slop/no-conditional-empty-object-spread": "error",
      "anti-slop/no-known-value-widening": "error",
      "anti-slop/no-module-mocking": "error",
      "anti-slop/no-object-parameters": "error",
      "anti-slop/no-reflect-apply": "error",
      "anti-slop/no-reflect-get": "error",
      "anti-slop/no-runtime-typeof": "error",
      "anti-slop/no-shape-in-symbol-names": "error",
      "anti-slop/no-unknown-parameters": "error",
      "anti-slop/no-unknown-returns": "error",
      "anti-slop/no-unknown-type-aliases": "error",
      "anti-slop/no-unsafe-dictionary-type": "error",
      "anti-slop/no-widen-then-assert": "error",
      "anti-slop/require-readable-spacing": "error",
      "anti-slop/require-safety-comment-for-type-assertion": "error",
      "jsx-a11y/alt-text": [
        "error",
        {
          elements: ["img"],
          img: ["Image"],
        },
      ],
      "jsx-a11y/anchor-has-content": "error",
      "jsx-a11y/anchor-is-valid": "error",
      "jsx-a11y/aria-activedescendant-has-tabindex": "error",
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-role": "error",
      "jsx-a11y/aria-unsupported-elements": "error",
      "jsx-a11y/autocomplete-valid": "error",
      "jsx-a11y/heading-has-content": "error",
      "jsx-a11y/html-has-lang": "error",
      "jsx-a11y/iframe-has-title": "error",
      "jsx-a11y/img-redundant-alt": "error",
      "jsx-a11y/label-has-associated-control": "error",
      "jsx-a11y/lang": "error",
      "jsx-a11y/media-has-caption": "error",
      "jsx-a11y/mouse-events-have-key-events": "error",
      "jsx-a11y/no-access-key": "error",
      "jsx-a11y/no-aria-hidden-on-focusable": "error",
      "jsx-a11y/no-distracting-elements": "error",
      "jsx-a11y/no-interactive-element-to-noninteractive-role": "error",
      "jsx-a11y/no-redundant-roles": "error",
      "jsx-a11y/role-has-required-aria-props": "error",
      "jsx-a11y/role-supports-aria-props": "error",
      "jsx-a11y/scope": "error",
      "jsx-a11y/tabindex-no-positive": "error",
    },
  },
  fmt: {
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 90,
    sortPackageJson: false,
{{#if styling-tailwind}}
    sortTailwindcss: {
      stylesheet: "./src/globals.css",
      functions: ["cn", "clsx"],
    },
{{/if}}
    ignorePatterns: ["bun.lock", "src/routeTree.gen.ts", "tools/oxlint/**"],
  },
  test: {
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
  build: {
    manifest: true,
  },
  environments: {
    worker: { build: { sourcemap: true } },
  },
  resolve: {
    dedupe: ["react", "react-dom"],
  },
  plugins: lazyPlugins((): Array<PluginOption> => [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
{{#if styling-stylex}}
    // SAFETY: @stylexjs/unplugin types framework factories as any while returning framework plugin objects.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- StyleX returns the Vite plugin shape at runtime
    stylex.vite({ runtimeInjection: false, useCSSLayers: true }) as PluginOption,
{{/if}}
    react(),
{{#if react-compiler}}
    babel({ presets: [reactCompilerPreset()] }),
{{/if}}
{{#if redact}}
    // SAFETY: redact's typed return is any while its runtime value is Vite plugin input.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- redact's vite plugin types return any
    redact({ environments: ["client"] }) as PluginOption,
{{/if}}
{{#if styling-tailwind}}
    tailwindcss(),
{{/if}}
    cloudflareVite({ viteEnvironment: { name: "worker" } }),
  ]),
});
