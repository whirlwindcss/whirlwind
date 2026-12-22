# Moving from Tailwind

If your project uses Tailwind v4 class names and a `@theme` block, the move is two edits.

## Check first

Search your CSS for features Whirlwind does not support yet.

```sh
grep -rnE "@(source|plugin|config|reference|import)|theme\(|--(spacing|alpha)\(" --include="*.css" --exclude-dir={node_modules,dist} .
```

If it finds only `@import "tailwindcss"`, go ahead. If it finds anything else, read [Compatibility](/docs/compatibility/) before you switch.

## Change the import

```css
/* before */
@import "tailwindcss";

/* after */
@import "@whirlwindcss/core";
```

Your `@theme` block and the rest of your CSS stay as they are.

## Change the build command

On Vite, swap the Tailwind plugin for the [Whirlwind one](/docs/vite/).

Anywhere else, replace the Tailwind command or plugin with the Whirlwind CLI.

```sh
npx @whirlwindcss/core -i app.css -o dist/app.css --minify
```

There is no PostCSS plugin or plugin for other bundlers yet. With those, run the command next to your dev server with `--watch`, and link the file it writes.

## Check it

```sh
npx @whirlwindcss/core check
```

This lists every class that no longer does anything, such as ones from a Tailwind plugin, and what to use instead. Read more about [check](/docs/cli/).

## Leave your classes alone

Every class keeps its name. Take up [grouping](/docs/grouping/) and [motion](/docs/springs/) where they help. Old and new can sit on the same element.
