{{#if styling-tailwind}}
import tailwindcss from "@tailwindcss/vite";
{{/if}}
import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  vite: {
    build: {
      manifest: true,
    },
{{#if styling-tailwind}}
    plugins: [tailwindcss()],
{{/if}}
  },
});
