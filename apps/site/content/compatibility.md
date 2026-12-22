# Compatibility

What matches Tailwind, how that is checked, and what is missing.

## What matches

Whirlwind compiles each class with its own engine and with Tailwind 4.3.5, then compares the rules byte for byte. This runs on every pull request.

| Check                      | Result                     |
| -------------------------- | -------------------------- |
| Tailwind's full class list | 23,286 of 23,286 identical |
| Every variant              | 359 of 359 identical       |

Arbitrary values such as `w-[calc(100%-2rem)]`, modifiers such as `bg-sky-500/50`, and stacked variants such as `dark:md:hover:` work too. So do `@apply`, `@utility`, `@custom-variant` and `@variant`, which are covered in [Theme variables and CSS](/docs/theme/).

## What is missing

| Feature                                   | What happens today                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `@utility` with a name ending in `-*`     | Stops with an error. Plain names work.                                                  |
| `@source`                                 | Left in the output. Whirlwind scans the folder you run it in. Change that with `--cwd`. |
| `@plugin`, `@config`                      | Left in the output. JavaScript plugins and config files are not loaded.                 |
| `@import` of your own files               | Left in the output, so the browser loads them. A `@theme` inside them is not read.      |
| `@reference`                              | Left in the output as written.                                                          |
| `theme()`, `--spacing()`, `--alpha()`     | Not evaluated. Use `var(--color-sky-500)` and `calc(var(--spacing) * 4)`.               |
| Options on `@theme`, such as `static`     | Accepted, but treated as a plain `@theme`. `inline` works as in Tailwind.               |
| Options on the import, such as `prefix()` | Not recognized. Use the import exactly as shown.                                        |
| Vite and PostCSS plugins                  | Not available. Use the [command line](/docs/cli/).                                      |

## Dark mode

`dark:` follows the system setting, as it does in Tailwind. Turn on [themes](/docs/themes/) and it follows the chosen theme instead. To switch it with a class of your own, define `dark` again.

```css
@custom-variant dark (&:where(.dark, .dark *));
```
