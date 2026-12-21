import { expect, test } from "bun:test";
import { score } from "./parity";

test("every scoreboard class matches Tailwind CSS output exactly", async () => {
  const misses = (await score()).filter((result) => !result.ok).map((result) => result.candidate);
  expect(misses).toEqual([]);
}, 120_000);
