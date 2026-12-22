# Theme variables and CSS

Add your own colors, fonts and sizes, and write plain CSS beside them.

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

## Use classes in your CSS

`@apply` puts classes inside a rule. It helps with HTML you cannot add classes to, such as rendered Markdown.

```css
.article a {
  @apply font-medium underline hover:text-sky-600;
}
```

A class Whirlwind does not know stops the build and tells you which one it was.

## Make your own classes

`@utility` turns a set of styles into one class. It is written only when you use it, and it works with `md:`, `hover:` and the rest.

```css
@utility card {
  @apply rounded-xl bg-white p-6 shadow-lg;
}
```

Other classes still win over it, so `card p-2` has the smaller padding.

End the name in `-*` to take a value.

```css
@utility glow-* {
  box-shadow: 0 0 calc(--value(integer) * 1px) --alpha(var(--color-sky-500) / 50%);
}
```

Now `glow-10`, `glow-24` and `md:glow-40` all work. Use `--value([length])` for values in brackets, `--value(--color-*)` for names from your theme, and `--modifier(integer)` for what comes after a slash.

## Use your theme in CSS

| Write                                  | To get                                   |
| -------------------------------------- | ---------------------------------------- |
| `--spacing(4)`                         | The same size as `p-4`                   |
| `--alpha(var(--color-sky-500) / 50%)`  | The same color as `bg-sky-500/50`        |
| `theme(--breakpoint-md)`               | The value itself, which `@media` needs   |

They work in brackets too, like `w-[--spacing(18)]`.

## Make your own variants

`@custom-variant` names a selector or a media query. Write `&` where the element goes.

```css
@custom-variant pinned (&:where([data-pinned], [data-pinned] *));
@custom-variant tall (@media (height >= 60rem));
```

Now `pinned:shadow-lg` and `tall:py-12` work. Use a block with `@slot` when you need more than one condition.

```css
@custom-variant pointed-at {
  @media (hover: hover) {
    &:hover {
      @slot;
    }
  }
}
```

Inside your own CSS, `@variant` uses any variant by name.

```css
.card {
  @variant dark {
    border-color: var(--color-slate-700);
  }
}
```

## Dark colors

Turn on [themes](/docs/themes/) to get light and dark colors that switch by themselves. For a one-off change, use `dark:`.
