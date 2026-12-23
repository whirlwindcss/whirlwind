# Moving from Tailwind

If your project uses Tailwind v4, one command does the move. Your class names stay as they are. To keep Tailwind and add only the motion classes, see [Motion for Tailwind](/docs/motion-for-tailwind/).

## See what would change

```sh
npx @whirlwindcss/core migrate
```

This only looks. It lists every line it would change, what it leaves to you, and any class that Whirlwind has no CSS for.

```
Would change

  app/globals.css:1
    - @import "tailwindcss";
    + @import "@whirlwindcss/core";
  postcss.config.mjs:3
    - "@tailwindcss/postcss": {},
    + "@whirlwindcss/core/postcss": {},
```

## Make the changes

```sh
npm install -D @whirlwindcss/core
npx @whirlwindcss/core migrate --write
```

Commit your work first. The command changes nothing if anything is uncommitted, or if git could not undo a change. It also stops when a part it can’t change would leave your project broken, and says which.

It changes four things.

- The `@import "tailwindcss"` line in your stylesheets
- The [Vite plugin](/docs/vite/)
- The [PostCSS plugin or Turbopack loader](/docs/nextjs/), which Next.js uses
- Tailwind’s command in your `package.json` scripts

Tailwind’s packages stay installed until you remove them, so nothing is lost if you change your mind. To go back, undo that commit. Classes that only Whirlwind has then do nothing, unless you add [the motion classes](/docs/motion-for-tailwind/) to Tailwind.

## shadcn/ui

Projects made with shadcn/ui work as they are. That includes its stylesheet, its color names and tw-animate-css.

## What it leaves to you

- `@plugin` and `@config`, because JavaScript plugins and config files are not loaded. For tailwindcss-animate, use tw-animate-css, which has the same classes.
- Options such as `prefix()` on the import, and imports of single parts such as `tailwindcss/theme.css`
- A class of your own that shares its name with one of Whirlwind’s, such as `press` or `fold`

Read [Compatibility](/docs/compatibility/) for the full list.

## Tailwind v3

Run Tailwind’s own upgrade tool first, then `migrate`.

```sh
npx @tailwindcss/upgrade
```

## Check it

```sh
npx @whirlwindcss/core check
```

This lists every class that does nothing, and what to use instead. Read more about [check](/docs/cli/).

Take up [grouping](/docs/grouping/) and [motion](/docs/springs/) where they help. Old and new can sit on the same element.
