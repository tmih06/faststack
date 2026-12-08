import { parseArgs } from "node:util";
import { greeting } from "./greeter";

const version = "0.1.0";

function printHelp(): void {
  console.log(`{{PROJECT_SLUG}} — example command line interface

USAGE
  {{PROJECT_SLUG}} <command> [options]

COMMANDS
  greet [name]   Print a greeting
  version        Print the version

OPTIONS
  --shout        Upper-case the greeting
  -h, --help     Show this help`);
}

function commandGreet(args: Array<string>): void {
  const parsed = parseArgs({
    args,
    allowPositionals: true,
    options: {
      shout: { type: "boolean" },
    },
  });

  const name = parsed.positionals[0] ?? "world";

  console.log(greeting({ name, shout: parsed.values.shout === true }));
}

export async function runCli(args: Array<string>): Promise<number> {
  const [command = "help", ...rest] = args;

  if (command === "greet") {
    commandGreet(rest);
  } else if (command === "version") {
    console.log(version);
  } else if (command === "help" || command === "--help" || command === "-h") {
    printHelp();
  } else {
    throw new Error(`unknown command "${command}"; run \`{{PROJECT_SLUG}} --help\``);
  }

  return 0;
}
