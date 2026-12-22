import { readFileSync } from "node:fs";

/** A file's text, without the mark some Windows editors put first. */
export const readText = (path: string): string => readFileSync(path, "utf8").replace(/^\uFEFF/, "");

export function fail(error: unknown): void {
  console.error(`whirlwind  error  ${error instanceof Error ? error.message : error}`);
}
