# Changelog

What changed in each version of `@whirlwindcss/core`. Changes to the website are not listed.

Whirlwind is below 1.0. A new middle number, such as 0.3.0, may change or remove something, and this page says what to do about it. A new last number, such as 0.2.5, never breaks anything on purpose.

## Unreleased

### Fixed

- `nth-last-*`, `nth-of-type-*` and `nth-last-of-type-*` now give the same CSS as in Tailwind. Before, they did nothing.
- `nth-odd:`, `nth-even:` and values such as `nth-2n:` no longer make CSS, because they do not exist in Tailwind. Use `odd:`, `even:` or `nth-[2n]:`.

## 0.3.0

### New

- Form components, `checkbox`, `radio`, `slider`, `file-input` and `field`. If you have the components import and a class of your own with one of these names, both now apply. Rename yours if that changes how it looks.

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
