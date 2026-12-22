# Themes

Write your colors once, then change the whole site with one attribute.

{{themes}}

## Turn them on

List the themes you want. The first is the default.

```css
@import "@whirlwindcss/core";
@themes light, dark;
```

Visitors whose device prefers the other scheme get the first theme on your list that has it. Write `@themes all;` for every built-in theme. Besides `light` and `dark` there are twenty, each named after a real wind.

## Use the colors

Each theme fills in the same names, so one set of classes suits all of them.

```html
<article class="rounded-xl border border-line bg-surface p-6 text-ink">
  <p class="text-muted">Changes with the theme, with no dark: classes.</p>
  <button class="rounded-lg bg-primary px-4 py-2 text-on-primary press">Save</button>
</article>
```

| Color                          | Use it for                        |
| ------------------------------ | --------------------------------- |
| `page`                         | The page background               |
| `surface`                      | Areas set into the page           |
| `raised`                       | Menus, dialogs and cards on top   |
| `ink`, `muted`                 | Main text and quieter text        |
| `line`                         | Borders and dividers              |
| `link`                         | The main color, readable as text  |
| `primary`, `accent`            | Buttons and highlights            |
| `success`, `warning`, `danger` | Status                            |
| `on-primary`, `on-accent`, …   | Text on top of the color it names |

They work in every color class, with opacity too, as in `bg-primary/20`.

## Switch theme

Set `data-theme` on the page.

```js
document.documentElement.dataset.theme = "sirocco";
```

Remove the attribute to follow the device again. To keep the choice, save it, then set it from a small script in the `<head>` so the page never flashes the wrong colors.

```html
<script>
  const saved = localStorage.getItem("theme");
  if (saved) document.documentElement.dataset.theme = saved;
</script>
```

## Motion follows too

Each built-in theme has its own pace. `bora` is short and crisp, `sirocco` drifts in, and `squall` travels further. Your `enter-*`, `exit-*` and `press` classes pick it up. To use one pace everywhere, set it once.

```css
@theme {
  --ww-enter-duration: 180ms;
  --ww-exit-duration: 120ms;
  --ww-enter-distance: 0.5rem;
  --ww-exit-distance: 0.5rem;
  --ww-press-scale: 0.97;
}
```

## Theme one section

`data-theme` works on any element, and themes can sit inside each other.

```html
<footer data-theme="typhoon" class="bg-page text-ink">
```

## Make your own

One color is enough. Whirlwind works out the rest. Pick one on the [theme page](/themes/) and copy the CSS, or write it yourself.

```css
@theme "brand" {
  --color-primary: #ff5a1f;
}
```

Add `brand` to the front of your `@themes` list to make it the default. A dark page color makes a dark theme.

```css
@themes brand, brand-dark;

@theme "brand" {
  --color-primary: #ff5a1f;
}
@theme "brand-dark" {
  --color-page: #1b1614;
  --color-primary: #ff8a5c;
}
```

Whatever page and main colors you pick, the text colors Whirlwind works out for them have a contrast of at least 4.5 to 1. Colors you set yourself are used exactly as written, so check those. They can be hex, `rgb()`, `hsl()`, `oklch()` or a `var()` that holds one of those.

## Change a built-in theme

Use its name and set only what should differ. Fonts, corners and any other [theme variable](/docs/theme/) can change too.

```css
@theme "dark" {
  --color-primary: var(--color-emerald-400);
  --radius-lg: 1rem;
}
```

To change something in every theme at once, set it in a plain `@theme` block with no name.

## The dark: variant

With `@themes` on, `dark:` follows the theme instead of the device. It applies inside every dark theme, your own included, and `not-dark:` in every light one.

A light section inside a dark one counts as light. If you put a third theme inside that, use the theme colors there instead of `dark:`.
