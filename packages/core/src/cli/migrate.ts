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
export function writePlan(cwd: string, { edits }: Plan): void {
  const status = spawnSync("git", ["status", "--porcelain", "--", "."], { cwd, encoding: "utf8" });
  if (status.error || status.status !== 0) throw new Error("--write needs a git repository, so you can undo it. Nothing was changed.");
  if (status.stdout.trim()) throw new Error("Commit or stash your changes first, so you can undo this. Nothing was changed.");
  for (const { file, after } of edits) writeFileSync(join(cwd, file), after);
}

/** The plan in words. */
export function describePlan({ edits, byHand, unknown, packages, manager }: Plan, isWritten: boolean): string {
  const { add, remove, run } = COMMANDS[manager];
  const out: string[] = [];
  if (edits.length) out.push(isWritten ? "Changed" : "Would change", "", ...edits.flatMap(changes), "");
  if (byHand.length) out.push("For you to do", "", ...byHand.map(({ file, line, what }) => `  ${file}:${line}\n    ${what}`), "");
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
