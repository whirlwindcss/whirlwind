# Hover without flicker

Move something on hover without it slipping out from under the pointer.

```html demo
<div class="group">
  <div class="grid h-24 w-40 place-items-center rounded-xl bg-raised font-medium text-ink shadow-control transition-transform spring-soft motion-safe:group-hover:-translate-y-2">
    Hover my edge
  </div>
</div>
```

## Why it flickers

With `hover:-translate-y-2` on the card itself, a pointer near the bottom edge starts the hover, and the card moves up and away from it. That ends the hover, so the card drops back onto the pointer, and it starts again.

## Put the hover on a wrapper

The wrapper stays where it is and only the part inside moves. Put `group` on the wrapper and `group-hover:` on the part that moves.

```html
<a href="/post" class="group block">
  <article class="transition-transform spring-soft motion-safe:group-hover:-translate-y-2">
    …
  </article>
</a>
```

### Good to know

- Moving and shrinking need a wrapper. Growing, as in `hover:scale-105`, does not, because the element grows toward the pointer.
- Hover classes only apply on devices that can hover, so a tap on a phone never leaves something stuck.
- [`whirlwind check`](/docs/cli/) finds these for you and says what to write.
