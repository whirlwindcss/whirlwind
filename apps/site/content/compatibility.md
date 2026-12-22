# Compatibility

What matches Tailwind, how that is checked, and what is missing.

## What matches

Whirlwind compiles each class with its own engine and with Tailwind 4.3.5, then compares the rules byte for byte. This runs on every pull request.

| Check                      | Result                     |
| -------------------------- | -------------------------- |
| Tailwind's full class list | 23,286 of 23,286 identical |
| Every variant              | 359 of 359 identical       |

Arbitrary values such as `w-[calc(100%-2rem)]`, modifiers such as `bg-sky-500/50`, and stacked variants such as `dark:md:hover:` work too. So do `@apply`, `@utility`, `@custom-variant` and `@variant`, which are covered in [Theme variables and CSS](/docs/theme/), and [`@source`](/docs/sources/). `--spacing()`, `--alpha()`, `--theme()` and `theme()` work in classes and in your CSS.

The stylesheets of shadcn/ui and tw-animate-css work as they are, so `animate-in fade-in-0` keeps doing what it does.

## What is missing

| Feature                                   | What happens today                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `@plugin`, `@config`                      | Left in the output. JavaScript plugins and config files are not loaded.                 |
| `@reference`                              | Left in the output as written.                                                          |
| Options on `@theme`, such as `static`     | Accepted, but treated as a plain `@theme`. `inline` works as in Tailwind.               |
| Options on the import, such as `prefix()` | Not recognized. Use the import exactly as shown.                                        |

## Dark mode

`dark:` follows the system setting, as it does in Tailwind. Turn on [themes](/docs/themes/) and it follows the chosen theme instead. To switch it with a class of your own, define `dark` again.

```css
@custom-variant dark (&:where(.dark, .dark *));
```
