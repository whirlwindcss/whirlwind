# Vite

The plugin works with Vite 5.2 and later, so it fits React, Vue, Svelte and anything else built on Vite. You don’t need Bun.

## 1. Install the package

```sh
npm install -D @whirlwindcss/core
```

## 2. Add the plugin

Put it in `vite.config.ts`, next to the plugins you already have.

```ts
import { defineConfig } from "vite";
import whirlwind from "@whirlwindcss/core/vite";

export default defineConfig({
  plugins: [whirlwind()],
});
```

## 3. Import Whirlwind

Add these lines to the top of a stylesheet your app already loads. The second one turns on a light and a dark theme.

```css
@import "@whirlwindcss/core";
@themes light, dark;
```

Start your dev server and use any class.

## How it works

The plugin reads the files in your project and writes only the CSS for the classes you use. When you save a file with a new class, the page gets the new CSS without reloading. `vite build` makes the final stylesheet and minifies it.

It looks in your Vite project’s root folder only. In a monorepo, classes used in a sibling package are not found yet. `vite build --watch` picks up a brand new file the next time you change an existing one.

## More than one stylesheet

Split your CSS with `@import` and a relative path. Themes, `@apply` and `@utility` work across all of the files.

```css
@import "@whirlwindcss/core";
@import "./theme.css";
@import "./buttons.css";
```

`@apply` and `@variant` only work in the stylesheet that imports Whirlwind and in the files it imports. They don’t work in CSS modules or in the `<style>` block of a Vue or Svelte component. Use classes in your markup there.
