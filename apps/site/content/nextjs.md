# Next.js and PostCSS

Next.js loads CSS through PostCSS. The same plugin works in any tool that does.

## 1. Install the package

```sh
npm install -D @whirlwindcss/core
```

## 2. Add the plugin

Put it in `postcss.config.mjs`.

```js
export default {
  plugins: {
    "@whirlwindcss/core/postcss": {},
  },
};
```

## 3. Import Whirlwind

Add these lines to the top of `app/globals.css`. The second one turns on a light and a dark theme.

```css
@import "@whirlwindcss/core";
@themes light, dark;
```

Run `npm run dev` and use any class. It works with Turbopack and with webpack.

## With the Turbopack loader

If your `next.config.ts` already loads Tailwind with `@tailwindcss/turbopack`, swap that line instead. You don’t need PostCSS then.

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@whirlwindcss/core/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
```

## Where classes are found

The plugin reads the files in the folder you run the command in. For a sibling package in a monorepo, add [`@source`](/docs/sources/). If you run the command from somewhere else, name your project’s folder.

```js
export default {
  plugins: {
    "@whirlwindcss/core/postcss": { base: import.meta.dirname },
  },
};
```

### Good to know

- `@apply` and `@variant` only work in the stylesheet that imports Whirlwind and in the files it imports. They don’t work in CSS modules.
- Keep only one of Tailwind and Whirlwind in the list of plugins.
