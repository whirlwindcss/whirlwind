# Command line

The `whirlwind` command scans your files and writes the CSS.

## Usage

```sh
npx @whirlwindcss/core -i app.css -o dist/app.css [--watch] [--minify]
```

| Option           | What it does                                                             |
| ---------------- | ------------------------------------------------------------------------ |
| `-i`, `--input`  | The stylesheet to compile. Without it, Whirlwind uses the default theme. |
| `-o`, `--output` | Where to write the CSS. Without it, the CSS goes to the terminal.        |
| `-w`, `--watch`  | Rebuild when a file changes.                                             |
| `-m`, `--minify` | Minify the output.                                                       |
| `--cwd`          | The folder to scan for classes. Defaults to the current folder.          |
| `-h`, `--help`   | Show the options.                                                        |

## Check your classes

```sh
npx @whirlwindcss/core check
```

This reads your class lists and tells you about two things.

- **Errors** are classes that do nothing, with the one you probably meant. It knows common names from shadcn/ui, tw-animate-css, daisyUI and Tailwind v3.
- **Warnings** work but could be better. It points out text that is hard to read on its background in any of your themes, motion that is too slow, and focus rings that were taken away.

```
src/card.html
  12:15    error    slide-in-from-top-2 is not a class. Use enter-fall.
  18:10    warning  text-gray-400 on bg-white is hard to read. Contrast is 2.5 to 1 and needs 4.5.

1 error and 1 warning in 8 files
```

It finds your stylesheet by itself and skips classes that your own CSS defines. The exit code is 1 when there are errors, so you can run it before a commit or in CI.

| Option          | What it does                                                         |
| --------------- | -------------------------------------------------------------------- |
| `check src`     | Checks only these files or folders.                                  |
| `-i app.css`    | The stylesheet to check against, when you have several.              |
| `--ignore`      | Names to skip, with commas between them, like `"swiper-*,lucide"`.    |
| `--json`        | Prints the results as JSON.                                          |

Contrast is measured only when the text and the background are set on the same element. Text on a background set further up is not checked.

## What gets scanned

Files ending in `html`, `js`, `jsx`, `ts`, `tsx`, `vue`, `svelte`, `astro`, `md`, `mdx`, `php`, `erb`, `liquid`, `twig`, `rs` or `py`, and a few close relatives.

Whirlwind skips `node_modules`, `dist`, `build`, `out`, `coverage` and any folder whose name starts with a dot. It also skips notes for AI tools, such as `AGENTS.md`.

To read other folders too, such as a package next to yours, see [Where classes are found](/docs/sources/).

## More than one stylesheet

`@import "./buttons.css";` brings in another file from your project, and `@apply` and `@theme` work inside it. The file has to exist, or the build stops with an error.

## Write whole class names

Whirlwind reads your files as text and does not run them, so a class put together from pieces is never seen.

```js
// not found
const tone = `bg-${color}-500`;

// found
const tone = color === "red" ? "bg-red-500" : "bg-sky-500";
```

## From JavaScript

The compiler is a function, for use in your own Bun or Node scripts.

```js
import { compile } from "@whirlwindcss/core";

const { build } = compile('@import "@whirlwindcss/core";');
const css = build(["p-4", "hover:(underline,text-sky-600)"]);
```
