# Where classes are found

Whirlwind reads the files in your project and makes CSS for the classes they use. Point it at other folders when your classes live elsewhere, such as in a monorepo.

## Add a folder

Name it in the stylesheet that imports Whirlwind. The path starts from the folder of that stylesheet.

```css
@import "@whirlwindcss/core";
@source "../../../packages/ui";
```

This works with the command line, `--watch`, `check` and the Vite plugin. When you save a file in that folder, the page updates.

A package you install works too. Name it to have it read, because `node_modules` is skipped otherwise.

```css
@source "../node_modules/@acme/ui";
```

## Use a pattern

```css
@source "../../../packages/*/src/**/*.tsx";
@source "../emails/*.{txt,html}";
```

`*` is anything in one name, `**` is any number of folders, and `{a,b}` is one or the other.

## Leave something out

```css
@source not "../src/legacy";
@source not "../src/**/*.test.tsx";
```

## Replace the project folder

Read a different folder than the one the command runs in, or only the ones you list.

```css
@import "@whirlwindcss/core" source("../src");
```

```css
@import "@whirlwindcss/core" source(none);
@source "../admin";
@source "../shared";
```

## Always make a class

Some names never appear in a file, such as ones kept in a database.

```css
@source inline("underline p-{1,2,4} {hover:,}bg-red-{100..900..100}");
@source not inline("container");
```

Braces are written out in full, so `{100..900..100}` counts from 100 to 900 in steps of 100.

## When a class is missing

Whirlwind tells you when a path finds no files.

```
whirlwind  warning  @source "../../packages/ui" finds no files. Paths start from the folder of the stylesheet.
```

If the path is right, look for names put together from pieces. Whirlwind reads your files as text, so write `bg-red-500` in full, not `bg-${color}-500`.

### Good to know

- These lines are written the way Tailwind writes them.
- For a folder, only common source files are read, such as `html`, `tsx`, `vue` and `php`. Name other kinds in a pattern, like `*.hbs`.
- `.gitignore` is not read. Whirlwind skips `node_modules`, `dist`, `build`, `out`, `coverage` and folders whose name starts with a dot, unless a path names them. In a package from `node_modules`, `dist` and `build` are read too.
