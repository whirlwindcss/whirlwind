# Scroll motion

Classes that follow the scroll position, without a script watching it. The homepage is made with them.

## Reveal

`scroll-reveal` fades something up into place as it scrolls into view.

```html
<section class="scroll-reveal">
  <h2>How it works</h2>
</section>
```

It follows your scrolling, so it goes back out if you scroll back. It is finished once 8rem is in view, or all of something shorter.

Change how far it moves with a variable. The default is 1rem.

```html
<section class="scroll-reveal [--ww-reveal-distance:2rem]">
```

### When to use it

Once or twice on a page that tells a story. On every section, it makes people wait for things they came to read. Leave it out of apps, docs and anything visited daily.

### Good to know

- Don’t add an `enter-*` or `animate-*` class to the same element.
- Reach a link or field inside with the keyboard and it is shown in full. So is everything in print. The same goes for `scroll-highlight` and `scroll-away`.
- It follows the nearest part of the page that scrolls. An `overflow-hidden` around it counts as one and stops it, so use `overflow-clip` there.

## Highlight

`scroll-highlight` starts dim and lights up as it nears the middle of the screen. Put it on each line of a large heading, so they light up one after another.

```html
<h2 class="grid gap-6 text-5xl font-bold *:scroll-highlight">
  <span>Your site works.</span>
  <span>It looks good.</span>
  <span>It just doesn’t move.</span>
</h2>
```

It needs more page below it. At the very end of a page it never gets far enough up to light. Keep it to a few large lines. Text people came to read should not start out dim. Change how dim with `[--ww-highlight-from:0.3]`.

## Drift

`scroll-drift-8` gives a page depth, also known as parallax. It passes a little faster than the page around it. A minus in front, as in `-scroll-drift-8`, makes it pass more slowly.

```html
<div class="grid grid-cols-2 gap-6">
  <div class="lg:scroll-drift-16">…</div>
  <div class="lg:-scroll-drift-10">…</div>
</div>
```

The number is the distance from the spacing scale, and any length works in square brackets. Everything is in its usual place when it is in the middle of the screen, so leave that much room above and below. At the very top or bottom of a page it may not get there.

It suits pictures and cards on larger screens. Leave out text people read as they scroll, and menus that open beside a button.

## Away

`scroll-away` sinks and fades as it leaves at the top, so the next part can pass over it. It is made for the first screen of a landing page.

```html
<section class="min-h-svh scroll-away">…</section>
<section class="relative">…</section>
```

Put `relative` on the next part. It keeps it in front, so its links can always be clicked.

Change how far it sinks with `[--ww-away-distance:3rem]`. The default is 6rem.

## Reading progress

`scroll-progress` makes a bar grow from empty to full as the page scrolls.

```html
<div
  aria-hidden="true"
  class="fixed inset-x-0 top-0 z-50 h-1
         bg-primary scroll-progress"
></div>
```

It suits long articles. In right-to-left pages it grows from the right.

## One at a time

Each of these is an animation, so use one per element. A class for something it animates, such as `translate-*` or `opacity-*`, does nothing on the same element. Put that on a wrapper.

## Older browsers

These need scroll-driven animations. Where a browser lacks them, everything is shown from the start and the progress bar stays hidden.

## On phones

Phones scroll first and move things a moment later, so anything that moves with the page would shake. There `scroll-reveal` and `scroll-away` only fade, and `scroll-drift-*` stays still.

## Reduced motion

With reduced motion turned on, `scroll-reveal`, `scroll-highlight` and `scroll-away` only fade, and `scroll-drift-*` stays still. The progress bar still grows, because it follows your own scrolling.
