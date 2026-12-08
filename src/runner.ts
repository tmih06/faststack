import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import type { ResolvedPostInstallStep } from "./engine.ts";

export interface CommandFailure {
  label: string;
  command: string;
  detail: string;
}

export interface PostScaffoldResult {
  ran: string[];
  warnings: CommandFailure[];
}

export function formatCommand(cmd: string, args: string[]): string {
  return [cmd, ...args].join(" ");
}

export function runCommand(cmd: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => reject(error));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else {
        const detail = (stderr || stdout).trim().split("\n").slice(-6).join("\n");
        reject(new Error(detail || `exited with code ${code ?? "unknown"}`));
      }
    });
  });
}

async function runWarningStep(
  label: string,
  cmd: string,
  args: string[],
  cwd: string,
  warnings: CommandFailure[],
  ran: string[],
): Promise<void> {
  const command = formatCommand(cmd, args);
  try {
    await runCommand(cmd, args, cwd);
    ran.push(label);
  } catch (error) {
    warnings.push({
      label,
      command,
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function runPostScaffold(options: {
  targetDir: string;
  git: boolean;
  install: boolean;
  postInstall: ResolvedPostInstallStep[];
}): Promise<PostScaffoldResult> {
  const ran: string[] = [];
  const warnings: CommandFailure[] = [];
  if (options.git) await runWarningStep("git init", "git", ["init"], options.targetDir, warnings, ran);
  if (options.install) {
    if (await fileExists(path.join(options.targetDir, "package.json"))) {
      await runWarningStep("bun install", "bun", ["install"], options.targetDir, warnings, ran);
    } else if (await fileExists(path.join(options.targetDir, "go.mod"))) {
      await runWarningStep("go mod download", "go", ["mod", "download"], options.targetDir, warnings, ran);
    }
  }
  for (const step of options.postInstall) {
    const when = step.when ?? "install";
    if (when === "install" && !options.install) continue;
    await runWarningStep(`${step.source}: ${formatCommand(step.cmd, step.args)}`, step.cmd, step.args, options.targetDir, warnings, ran);
  }
  return { ran, warnings };
}
