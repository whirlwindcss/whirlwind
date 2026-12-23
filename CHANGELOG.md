# Changelog

What changed in each version of `@whirlwindcss/core`. Changes to the website are not listed.

Whirlwind is below 1.0. A new middle number, such as 0.3.0, may change or remove something, and this page says what to do about it. A new last number, such as 0.2.5, never breaks anything on purpose.

## Unreleased

### Fixed

- `min-[calc(48rem-1px)]:`, `max-[clamp(1rem,2vw,3rem)]:` and other values in brackets that do not start with a digit now give the same CSS as in Tailwind. Before, they did nothing.
- `min-[theme(--breakpoint-md)]:` and other breakpoints written with a function now come out in the same order as in Tailwind when they are used next to others.
- `min-md/name:` and other breakpoints with a name after a slash no longer make CSS, because the name means nothing there and Tailwind gives none. Leave the name out.
- In Safari, a `menu` or `tooltip` that turns around at the edge of the window keeps its border and shadow, and any border, shadow, ring or outline class you add.

## 0.4.0

### Changed

- `nth-odd:`, `nth-even:` and values such as `nth-2n:` no longer make CSS, because they do not exist in Tailwind. If you use them, write `odd:`, `even:` or `nth-[2n]:` instead.

### Fixed

- `nth-last-*`, `nth-of-type-*` and `nth-last-of-type-*` now give the same CSS as in Tailwind. Before, they did nothing.

## 0.3.0

### New

- Form components, `checkbox`, `radio`, `slider`, `file-input` and `field`. If you have the components import and a class of your own with one of these names, both now apply, and ours can win over yours, also when yours is an `@utility`. Rename yours if that changes how it looks.

## 0.2.4

### New

- `@whirlwindcss/core/motion.css` adds the motion classes to a project that keeps Tailwind CSS v4. Read [Motion for Tailwind](https://whirlwindcss.com/docs/motion-for-tailwind/).

### Fixed

- `dialog`, `drawer` and `toast` animate out in Safari. They used to vanish.
- The arrow of a `select` keeps its shape in Safari.
- The text of a `tooltip` no longer shifts by part of a pixel when it has opened.

## 0.2.3

### Fixed

- `tabs` and `accordion` move smoothly in Safari.

## 0.2.2

### Fixed

- Motion, menus and tooltips behave better on phones.
