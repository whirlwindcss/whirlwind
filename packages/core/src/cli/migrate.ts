import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Edit, type Plan, planMigration } from "../migrate/plan";

const COMMANDS: Record<Plan["manager"], { add: string; remove: string; run: string }> = {
  npm: { add: "npm install -D", remove: "npm uninstall", run: "npx" },
  pnpm: { add: "pnpm add -D", remove: "pnpm remove", run: "pnpm dlx" },
  yarn: { add: "yarn add -D", remove: "yarn remove", run: "yarn dlx" },
  bun: { add: "bun add -d", remove: "bun remove", run: "bunx" },
};
/** Enough to see what kind of classes they are. */
const MAX_UNKNOWN = 20;

/** Moves a Tailwind v4 project over. Shows the changes, and makes them only when asked. */
export function migrate(cwd: string, write: boolean): void {
  const plan = planMigration(cwd);
  if (write) writePlan(cwd, plan);
  console.log(describePlan(plan, write));
}

/** Every changed file can be put back with git, so git has to know how it was. */
export function writePlan(cwd: string, { edits, byHand }: Plan): void {
  const first = byHand.find(({ isBlocking }) => isBlocking);
  if (first) throw new Error(`Nothing was changed, because the project would stop working halfway. Fix this first.\n\n${place(first)}`);
  const status = git(cwd, "status", "--porcelain", "--untracked-files=all", "--", ".");
  if (status === null) throw new Error("--write needs a git repository, so you can undo it. Nothing was changed.");
  if (status.trim()) throw new Error("Commit or stash your changes first, so you can undo this. Nothing was changed.");
  const tracked = new Set((git(cwd, "ls-files", "-z", "--", ".") ?? "").split("\0"));
  const unknown = edits.find(({ file }) => !tracked.has(file));
  if (unknown)
    throw new Error(
      `git does not keep ${unknown.file}, so you could not undo a change to it. Commit it, or remove it. Nothing was changed.`,
    );
  for (const { file, after } of edits) writeFileSync(join(cwd, file), after);
}

function git(cwd: string, ...args: string[]): string | null {
  const { error, status, stdout } = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
  return error || status !== 0 ? null : stdout;
}

const place = ({ file, line, what }: Plan["byHand"][number]) => `  ${file}:${line}\n    ${what}`;

/** The plan in words. */
export function describePlan({ edits, byHand, unknown, packages, manager }: Plan, isWritten: boolean): string {
  const { add, remove, run } = COMMANDS[manager];
  const out: string[] = [];
  if (edits.length) out.push(isWritten ? "Changed" : "Would change", "", ...edits.flatMap(changes), "");
  const isBlocked = byHand.some(({ isBlocking }) => isBlocking);
  if (byHand.length)
    out.push(isBlocked ? "For you to do, before --write can change anything" : "For you to do", "", ...byHand.map(place), "");
  if (unknown.length) {
    const shown = unknown.slice(0, MAX_UNKNOWN).map(({ name, count }) => `  ${name}${count > 1 ? `  (${count} times)` : ""}`);
    const more = unknown.length - shown.length;
    out.push(
      "Classes with no CSS in Whirlwind. Some may have had none before.",
      "",
      ...shown,
      ...(more > 0 ? [`  and ${more} more`] : []),
      "",
    );
  }
  const steps = [
    `${add} @whirlwindcss/core`,
    ...(isWritten || edits.length === 0 ? [] : [`${run} @whirlwindcss/core migrate --write`]),
    `${run} @whirlwindcss/core check`,
    ...(packages.length ? [`${remove} ${packages.join(" ")}    once everything works`] : []),
  ];
  out.push("Next", "", ...steps.map((step) => `  ${step}`));
  return out.join("\n");
}

/** The lines that differ. Edits swap words, so the lines still match up. */
function changes({ file, before, after }: Edit): string[] {
  const old = before.split(/\r?\n/);
  return after
    .split(/\r?\n/)
    .flatMap((line, index) => (line === old[index] ? [] : [`  ${file}:${index + 1}\n    - ${old[index].trim()}\n    + ${line.trim()}`]));
}
