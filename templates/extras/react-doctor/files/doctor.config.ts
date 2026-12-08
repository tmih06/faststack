import { defineConfig } from "react-doctor/api";

export default defineConfig({
  ignore: {
    files: ["dist/**", "coverage/**", "tools/oxlint/**"],
  },
});
