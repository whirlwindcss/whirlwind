# Command line

The `whirlwind` command scans your files and writes the CSS.

## Usage

```sh
bunx whirlwind -i app.css -o dist/app.css [--watch] [--minify]
```

| Option           | What it does                                                             |
| ---------------- | ------------------------------------------------------------------------ |
| `-i`, `--input`  | The stylesheet to compile. Without it, Whirlwind uses the default theme. |
| `-o`, `--output` | Where to write the CSS. Without it, the CSS goes to the terminal.        |
| `-w`, `--watch`  | Rebuild when a file changes.                                             |
| `-m`, `--minify` | Minify the output.                                                       |
| `--cwd`          | The folder to scan for classes. Defaults to the current folder.          |
| `-h`, `--help`   | Show the options.                                                        |

## What gets scanned

Files ending in `html`, `js`, `jsx`, `ts`, `tsx`, `vue`, `svelte`, `astro`, `md`, `mdx`, `php`, `erb`, `liquid`, `twig`, `rs` or `py`, and a few close relatives.

Whirlwind skips `node_modules`, `dist`, `build`, `out`, `coverage` and any folder whose name starts with a dot.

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
