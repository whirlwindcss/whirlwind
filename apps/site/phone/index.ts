import { join } from "node:path";
import { withPhones } from "./browsers.ts";
import { checkLooks, PICTURES } from "./looks.ts";
import { checkMotion, MOVES } from "./motion.ts";
import { checkUse } from "./use.ts";

/** Tries the built site on two simulated phones. Build it first. */
const problems = await withPhones(async (phones) => {
  // Motion goes first and alone, because a busy computer drops frames and that looks like a jump.
  const motion = await Promise.all(phones.map(checkMotion));
  const [looks, ...use] = await Promise.all([checkLooks(phones), ...phones.map(checkUse)]);
  return [...motion.flat(), ...looks, ...use.flat()];
});

process.stdout.write(`${MOVES.length} moves, every component and every page, in Safari's engine and Chrome's\n`);
process.stdout.write(`Look at ${join(PICTURES, "components.png")}\n`);
if (problems.length > 0) {
  process.stdout.write(`\n${problems.length} to fix\n${problems.map((problem) => `  ${problem}`).join("\n")}\n`);
  process.exitCode = 1;
} else process.stdout.write("\nNothing to fix\n");
