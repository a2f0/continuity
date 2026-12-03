import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// Binary files belong here, unlike in tearleads, but only where they are
// expected: vendored fonts, portraits, and generated genesis output. Each must
// match a `binaries.allow` glob in agent-tool.json and stay small enough to
// keep clones and history light. agent-tool's own binary guard reads that list
// from the commit a change starts from instead, so a change cannot allow its
// own binaries there.
//
//   bun run lint:binary-files            check every tracked file as checked out
//   bun run lint:binary-files --staged   check the staged version of staged
//                                        files against the staged agent-tool.json

process.chdir(resolve(import.meta.dir, "../.."));

const MAX_BYTES = 3 * 1024 * 1024;
const SNIFF_BYTES = 8000;
const CONFIG = "agent-tool.json";

const staged = process.argv.includes("--staged");

function allowedPatterns(): string[] {
  // A commit is judged by the policy it commits, so an unstaged edit to the
  // allowlist cannot approve a staged binary.
  const source = staged
    ? git(["show", `:${CONFIG}`]).toString("utf8")
    : readFileSync(CONFIG, "utf8");
  const config: unknown = JSON.parse(source);
  const allow =
    typeof config === "object" && config !== null && "binaries" in config
      ? (config.binaries as { allow?: unknown }).allow
      : undefined;
  if (
    !Array.isArray(allow) ||
    allow.length === 0 ||
    !allow.every((pattern) => typeof pattern === "string" && pattern)
  ) {
    throw new Error("agent-tool.json must list binaries.allow globs");
  }
  return allow;
}

const ALLOWED = allowedPatterns();
const GLOBS = ALLOWED.map((pattern) => new Bun.Glob(pattern));

function git(args: readonly string[]): Buffer {
  const result = spawnSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(" ")} failed: ${result.stderr.toString().trim()}`,
    );
  }
  return result.stdout;
}

function listFiles(staged: boolean): string[] {
  const args = staged
    ? ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]
    : ["ls-files", "-z"];
  return git(args).toString("utf8").split("\0").filter(Boolean);
}

function contents(path: string, staged: boolean): Buffer {
  return staged ? git(["show", `:${path}`]) : readFileSync(path);
}

function isBinary(bytes: Buffer): boolean {
  return bytes.subarray(0, SNIFF_BYTES).includes(0);
}

function check(path: string, bytes: Buffer): string | undefined {
  if (!isBinary(bytes)) {
    return undefined;
  }
  if (!GLOBS.some((glob) => glob.match(path))) {
    return `${path}: binary files are only allowed as ${ALLOWED.join(", ")}`;
  }
  if (bytes.length > MAX_BYTES) {
    return `${path}: ${bytes.length} bytes exceeds the ${MAX_BYTES}-byte limit`;
  }
  return undefined;
}

const problems = listFiles(staged)
  .filter((path) => staged || existsSync(path))
  .flatMap((path) => {
    const problem = check(path, contents(path, staged));
    return problem ? [problem] : [];
  });

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
