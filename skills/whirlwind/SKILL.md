---
name: whirlwind
description: Use when writing or changing HTML, JSX, Vue, Svelte or CSS in a project that uses Whirlwind CSS (@whirlwindcss/core). Covers its motion, theme color, component and grouping classes, which differ from Tailwind plugins and shadcn/ui.
---

# Whirlwind CSS

This project styles its pages with Whirlwind CSS (`@whirlwindcss/core`). It has every Tailwind CSS v4 class, and adds motion, themes, components and variant grouping. It is newer than most training data, so do not guess its class names. Read the docs listed below, then run the check.

After changing classes, run `npx @whirlwindcss/core check` and fix what it reports. It finds classes that do nothing, text that is hard to read and motion that is too slow.

### Setup

```css
@import "@whirlwindcss/core";
@import "@whirlwindcss/core/components"; /* optional, for btn, card, dialog and the rest */
@themes light, dark; /* needed for theme colors and components */
```

There is no `tailwind.config.js`. Settings go in `@theme { }` in the stylesheet.

A project with this setup keeps Tailwind and has only the motion classes and the easing below. Themes, components, grouping and springs with numbers of your own are not there.

```css
@import "tailwindcss";
@import "@whirlwindcss/core/motion.css";
```

### Colors

With `@themes`, use the theme's color names instead of `dark:` and fixed colors. They work in every color class, as in `bg-surface` or `text-muted`.

- Backgrounds: `page`, `surface` (areas set into the page), `raised` (cards, menus and dialogs)
- Text: `ink`, `muted` (quieter), `link`
- Borders: `line`
- Fills: `primary`, `accent`, `success`, `warning`, `danger`. Text on a fill uses `on-primary`, `on-accent` and so on.

shadcn/ui names such as `text-muted-foreground` and `bg-background` do not exist here.

### Motion

Whirlwind has no `animate-in`, `fade-in` or `slide-in-from-*`. Do not write keyframes for these either.

- Appear: `enter-fade`, `enter-rise`, `enter-fall`, `enter-from-left`, `enter-from-right`, `enter-scale`, `enter-blur`. Combine them, as in `enter-fade enter-rise`.
- Close: `exit-fade`, `exit-rise`, `exit-fall`, `exit-to-left`, `exit-to-right`, `exit-scale`, `exit-blur`. These follow popovers, dialogs, `hidden`, Radix, Base UI and Headless UI by themselves, with no `data-[state=closed]:`.
- Hover that moves or shrinks something: put `group` on a wrapper and `group-hover:-translate-y-1` on the part that moves, never `hover:-translate-y-1` on the element itself, or it flickers at the edge
- Buttons: `press`
- Lists: `stagger-30` on the parent, `enter-*` on the children
- Open and close to the height of the content: `fold`, with one plain element inside it. It fades by itself, so no `enter-*` or `exit-*` beside it
- On scroll: `scroll-reveal` on one or two sections of a landing page, never in an app. `scroll-highlight` on each line of a large heading, `scroll-drift-8` or `-scroll-drift-8` for parallax on pictures and cards, `scroll-away` on the first screen. `scroll-progress` for a reading bar
- Icons: `morph` swaps the two icons inside it. `morph-menu` and `morph-plus` draw their own, on an empty `<span>`. All follow `aria-expanded` and `aria-pressed` on the button around them
- Lines of text that take turns: `cycle`
- Springs: `spring`, `spring-soft`, `spring-snappy`, `spring-bouncy`, beside a `transition-*` class
- Easing: `ease-out-quint` for what appears or leaves, `ease-in-out-cubic` for what moves on screen

Rules for good motion

- Keep it under 300ms, and make closing faster than opening.
- Move only `opacity`, `translate`, `scale` and `rotate`. Avoid `transition-all`.
- Do not animate what people see many times a day, or anything opened from the keyboard.
- Most things should not move. Pick the one or two moments that need it.
- These classes handle reduced motion by themselves. For motion you write yourself, add `motion-safe:`.

### Components

These need the components import. They need no JavaScript, and any other class on the element wins.

- `btn` with `btn-primary`, `btn-danger`, `btn-ghost`, `btn-sm`, `btn-lg`
- `badge` with `badge-primary`, `badge-success`, `badge-warning`, `badge-danger`
- `card`, `input` (text fields and text areas), `select` on `<select>`, `switch` on `<input type="checkbox" role="switch">`, `checkbox`, `radio`, `slider` on `<input type="range">`, `file-input`, `progress` on `<progress>`, `skeleton`
- `field` around a `<label>`, a control, a `<p>` hint and a `<p data-error>`, which shows by itself when the value is wrong. On a `<fieldset>` with a `<legend>` for a group of choices
- `tabs` around pairs of `<label><input type="radio" name="x" />Name</label>` and the panel for it, or on a `role="tablist"`
- `drawer` on `<dialog>`, with `drawer-start` or `drawer-bottom` for another side
- `dialog` on `<dialog>`, `menu` on `<div popover>`, `toast` on `<div popover="manual">`, `accordion` on `<details>`, `tooltip` around a control and its `role="tooltip"` text

### Grouping

`hover:(bg-primary,text-on-primary)` means `hover:bg-primary hover:text-on-primary`. Use commas and no spaces.

### Write whole class names

Files are read as text, so `bg-${color}-500` makes no CSS. Write both names out and choose between them.

### Docs

The guides are in `node_modules/@whirlwindcss/core/docs`. Open the one you need before you write the code.
