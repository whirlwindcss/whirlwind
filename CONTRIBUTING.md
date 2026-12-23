# Contributing

Thanks for helping. Bug reports, fixes, docs and ideas are all welcome, and you do not need to be an expert.

## Report a bug

[Open an issue](https://github.com/whirlwindcss/whirlwind/issues) with

- the HTML and CSS that show it, as short as you can make them. A link from the [playground](https://whirlwindcss.com/play/) is ideal
- what you expected, and what happened
- the browser and device, if it is about how something looks or moves

For anything that looks wrong on a phone, a screenshot or a recording helps most.

## Suggest something

Open an issue before you build anything big, so nobody spends a weekend on something that does not fit. Small fixes can go straight to a pull request.

## Set it up

You need [Bun](https://bun.sh) 1.3 or later. The phone check also needs [Node](https://nodejs.org) 24.

```sh
git clone https://github.com/whirlwindcss/whirlwind.git
cd whirlwind
bun install
bun run --cwd apps/site dev    # the site, at http://localhost:4321
```

The engine and the components are in `packages/core`. The website and the docs are in `apps/site`.

## Check your change

```sh
bun test           # all tests
bun run check      # types, lint and formatting
bunx biome check --write .    # fixes most of what lint finds
```

If you changed how something looks or moves, also run the phone check. It opens the site as a phone, in Safari's engine and in Chrome's.

```sh
bunx playwright install webkit chromium    # only the first time
bun run phone
```

Then look at `.tmp/phone/components.png`, where every component is shown in both browsers.

If you changed the engine, compare it with Tailwind too.

```sh
bun run parity
```

## What we look for

- **A test that fails without your change.** For a bug, write that first.
- **Tailwind classes stay the same.** They must give the same CSS as Tailwind, byte for byte.
- **Motion is quick and quiet.** Entrances take about 180 ms and exits about 120 ms, and nothing in an interface takes longer than 300 ms. With reduced motion turned on, fades stay and movement stops.
- **Everyone can use it.** Things work with a keyboard, can be read in every theme, and are at least 44 pixels high on a phone.
- **Components need no JavaScript.** Any other class on the element wins.
- **Docs come along.** A new class or component gets a short example in `apps/site/content`.

## Open a pull request

1. Make a branch, and keep it to one change.
2. Start the title with what kind of change it is, such as `fix: tabs jump in Safari`. We use `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci` and `chore`.
3. Say what changed and how you tested it. If it can be seen, add a picture.

CI runs the same checks and has to pass before it is merged.

By contributing, you agree that your work is shared under the [MIT license](LICENSE).
