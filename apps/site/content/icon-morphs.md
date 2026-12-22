# Icon morphs

Turn one icon into another when something opens, plays or switches on.

{{morphs}}

## Swap two icons

Put both icons inside `morph`. The first shows when the button is off, the second when it is on.

```html
<button aria-label="Play" aria-pressed="false">
  <span class="morph">
    <svg><!-- play --></svg>
    <svg><!-- pause --></svg>
  </span>
</button>
```

The icons share one spot, so the button never changes size. One fades, shrinks and blurs away as the other arrives.

## What turns it on

`morph` watches the button directly around it, or itself, for any of these.

| State                                                            | Typical use                |
| ---------------------------------------------------------------- | -------------------------- |
| `aria-pressed="true"`                                            | Play, mute, favorite       |
| `aria-expanded="true"`                                           | Menus and accordions       |
| `aria-checked="true"`                                            | Switches                   |
| `data-state="open"`, `data-state="checked"` or `data-state="on"` | Radix components           |
| An open `<details>`, with `morph` inside its `<summary>`         | Accordions without scripts |

Your script only has to change the attribute, which screen readers need anyway.

## Turn it on yourself

For any other state, put `morph-on` behind a variant. This one follows a popover, with no script at all.

```html
<div class="group">
  <button popovertarget="menu" aria-label="Menu">
    <span class="morph group-has-open:morph-on">
      <svg><!-- menu --></svg>
      <svg><!-- close --></svg>
    </span>
  </button>
  <nav popover id="menu">…</nav>
</div>
```

`morph-off` does the opposite.

## Menu to close

Two lines can turn into an X by moving, which looks better than a swap. The menu button on this site works like this on a phone.

```html
<div class="group">
  <button popovertarget="menu" aria-label="Menu">
    <span aria-hidden="true" class="grid size-5 content-center gap-1.5">
      <span class="h-0.5 rounded-full bg-current
                   transition-[translate,rotate] duration-200 ease-in-out-cubic
                   motion-reduce:transition-none
                   group-has-open:(translate-y-1,rotate-45)"></span>
      <span class="h-0.5 rounded-full bg-current
                   transition-[translate,rotate] duration-200 ease-in-out-cubic
                   motion-reduce:transition-none
                   group-has-open:(-translate-y-1,-rotate-45)"></span>
    </span>
  </button>
  <nav popover id="menu">…</nav>
</div>
```

## Timing

A morph takes 150ms. Change it with `[--ww-morph-duration:250ms]`.

## Reduced motion

With reduced motion turned on, `morph` only fades, and the two lines switch without moving.
