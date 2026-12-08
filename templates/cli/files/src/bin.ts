#!/usr/bin/env bun
import { runCli } from "./cli";

try {
  process.exitCode = await runCli(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`{{PROJECT_SLUG}}: error: ${message}`);
  process.exitCode = 1;
}
