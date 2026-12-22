import { expect, test } from "bun:test";
import { compile } from "../src/compile";

/** Words every JavaScript object answers to. A plain lookup finds a function where a value should be. */
const WORDS = ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__"];

test("words that every object has are not classes, and never break a build", () => {
  const compiler = compile('@import "@whirlwindcss/core";\n@import "@whirlwindcss/core/components";\n@themes light, dark;');
  const { statics, roots } = compiler.utilities.names();
  const variants = ["group", "peer", "has", "not", "in", "data", "aria", "supports", "nth", "min", "max", "@", "@max"];
  const names = WORDS.flatMap((word) => [
    ...[...roots, ...statics].flatMap((root) => [`${root}-${word}`, `-${root}-${word}`, `${root}-1/${word}`]),
    ...["", ...variants.map((variant) => `${variant}-`)].map((variant) => `${variant}${word}:flex`),
    word,
  ]);
  const css = compiler.build(names);
  expect(css).not.toContain("native code");
  expect(css).not.toContain("[object");
});
