---
name: check-phone
description: Use after any change to a component, an animation or a page in this repo, and before every commit, merge or release that touches packages/core/src or apps/site. Finds what looks or moves wrong on an iPhone, such as lopsided arrows, animations that jump and pages that zoom.
---

# Check it on a phone

Tests that read the CSS cannot see that an arrow is lopsided. Three bugs reached a real iPhone because someone checked that a thing opened, and not how it looked or moved. So look.

## 1. Run it

```sh
bun run phone
```

It takes about two minutes. It builds the site, then opens it in Safari's engine and in Chrome's, both as phones. If the browsers are missing, run `bunx playwright install webkit chromium` first. Run nothing heavy beside it, because a busy computer drops frames.

It reports

- anything that jumps instead of moving, counted in frames, both opening and closing
- any shape Safari draws differently from Chrome
- script errors, pages wider than the phone, small targets, fields that zoom in, and closed things that can still be tapped, also on the smallest iPhone and held sideways in the dark

Fix the cause. Never raise a limit or add to `jumps` to make it pass, unless the browser cannot do it and you can say why.

## 2. Look at the pictures

Open `.tmp/phone/components.png` and look at every picture, Safari beside Chrome. Zoom in on the small parts, which are arrows, check marks, borders, corners, switches and the line under tabs. Ask of each whether it is even, centered, whole and the same in both. The script only finds differences between the two, so what is wrong in both is yours to find.

Text looks thinner in Safari's picture on Windows. That is the test browser, not the site.

## 3. Add what is new

- Something new that opens, closes or slides gets a line in `MOVES` in `apps/site/phone/motion.ts`.
- A new component gets a demo in `apps/site/content/components.md`, which puts it in the pictures.
- For a bug someone reports, first make this check fail on it. Then fix it.

## 4. Say what you know

This is Safari's engine on a computer, not an iPhone. It cannot judge how scrolling feels, the toolbar that slides away, or the notch. Say which parts were tested this way, and ask for a look on a real phone when a change touches those.
