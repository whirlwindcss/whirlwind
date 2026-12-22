# Scroll motion

Two classes that follow the scroll position, without a script watching it.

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
- An element with a link or field that has focus is always shown in full, and so is everything in print.
- It follows the nearest part of the page that scrolls. An `overflow-hidden` around it counts as one and stops it, so use `overflow-clip` there.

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

## Older browsers

These need scroll-driven animations. Where a browser lacks them, everything is shown from the start and the progress bar stays hidden.

## Reduced motion

With reduced motion turned on, `scroll-reveal` only fades. The progress bar still grows, because it follows your own scrolling.
