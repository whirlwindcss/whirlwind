# Theme variables and CSS

Add your own colours, fonts and sizes, and write plain CSS beside them.

## Add tokens

Variables in `@theme` become classes.

```css
@import "@whirlwindcss/core";

@theme {
  --color-brand: oklch(0.72 0.19 48);
  --font-display: "Archivo", sans-serif;
  --breakpoint-3xl: 120rem;
}
```

That gives you `bg-brand`, `text-brand/50`, `font-display`, `3xl:flex` and so on. Only the variables you use end up in the output.

## Replace the defaults

Set a whole group to `initial` to clear it, then add your own.

```css
@theme {
  --color-*: initial;
  --color-ink: #1a1a1a;
  --color-paper: #ffffff;
}
```

## Write your own CSS

Anything else in the file is kept and placed after the generated classes. Theme variables are there to use.

```css
@import "@whirlwindcss/core";

.article a {
  color: var(--color-sky-600);
}
```

CSS outside a layer beats every class. Put it in `@layer base` or `@layer components` if classes should win.

```css
@layer components {
  .card {
    padding: calc(var(--spacing) * 6);
  }
}
```

## Dark colours

Turn on [themes](/docs/themes/) to get light and dark colours that switch by themselves. For a one-off change, use `dark:`.
