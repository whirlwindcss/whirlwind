import { statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { lint, type Problem } from "../lint/index";
import { isSource } from "../scan";
import { readProject } from "./project";
import { readText } from "./shared";

export type CheckOptions = { cwd: string; input?: string; paths: string[]; ignore: string[]; json: boolean };
export type FileProblems = { file: string; problems: Problem[] };

/** Prose is full of class names that nobody means to use. */
/** Bigger than any file written by hand. */
const MAX_SIZE = 1_000_000;
const PROSE = /\.(?:md|mdx)$/;

/** `lucide-*,swiper` as a test for names. */
function ignorer(patterns: string[]): (name: string) => boolean {
  const tests = patterns.map((pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`));
  return (name) => tests.some((test) => test.test(name));
}

/** Checks the files given, or every source file in the project. */
export function checkProject({ cwd, input, paths, ignore }: Omit<CheckOptions, "json">): {
  stylesheet: string | null;
  count: number;
  files: FileProblems[];
} {
  const { compiler, stylesheet, isOwn, files: sources } = readProject(cwd, input);
  const isIgnored = ignorer(ignore);
  const wanted = paths.map((path) => relative(cwd, resolve(cwd, path)).replaceAll("\\", "/"));
  const all = sources
    .list()
    .map((file) => relative(cwd, file).replaceAll("\\", "/"))
    .filter((file) => isSource(file) && !PROSE.test(file) && statSync(join(cwd, file)).size <= MAX_SIZE);
  const missing = wanted.find((path) => path !== "" && !all.some((file) => file === path || file.startsWith(`${path}/`)));
  if (missing) throw new Error(`Nothing to check at ${missing}`);
  const chosen = wanted.length
    ? all.filter((file) => wanted.some((path) => path === "" || file === path || file.startsWith(`${path}/`)))
    : all;
  const files = chosen
    .map((file) => ({ file, problems: lint(readText(join(cwd, file)), compiler, (name) => isOwn(name) || isIgnored(name)) }))
    .filter(({ problems }) => problems.length > 0);
  return { stylesheet, count: chosen.length, files };
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Prints what it finds. The exit code is 1 when a class does nothing, so it can guard a commit or a build. */
export function check(options: CheckOptions): number {
  const { stylesheet, count, files } = checkProject(options);
  const problems = files.flatMap((file) => file.problems);
  const errors = problems.filter((problem) => problem.level === "error").length;
  if (options.json) {
    console.log(JSON.stringify({ stylesheet, checked: count, errors, warnings: problems.length - errors, files }, null, 2));
    return errors ? 1 : 0;
  }
  for (const { file, problems } of files) {
    console.log(file);
    for (const { line, column, level, message } of problems)
      console.log(`  ${`${line}:${column}`.padEnd(8)} ${level.padEnd(8)} ${message}`);
    console.log("");
  }
  if (stylesheet === null)
    console.log("No stylesheet imports Whirlwind, so this used the default themes and components. Name yours with -i.");
  console.log(
    problems.length
      ? `${plural(errors, "error")} and ${plural(problems.length - errors, "warning")} in ${plural(count, "file")}`
      : `${plural(count, "file")} checked, no problems`,
  );
  return errors ? 1 : 0;
}
