import { isCancelledError, runCli } from "./cli.ts";

try {
  process.exitCode = await runCli(process.argv.slice(2));
} catch (error) {
  if (isCancelledError(error)) {
    console.error("Scaffolding cancelled");
    process.exitCode = 130;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`faststack: error: ${message}`);
    if (process.env.FASTSTACK_DEBUG === "1" && error instanceof Error && error.stack) console.error(error.stack);
    process.exitCode = 1;
  }
}
