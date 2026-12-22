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

## Spin

Add `morph-spin` to turn the icons a quarter as they swap. It suits round icons, like a sun and a moon.

```html
<span class="morph morph-spin">
  <svg><!-- sun --></svg>
  <svg><!-- moon --></svg>
</span>
```

## Menu and plus

These two draw the icon for you, so there is no SVG to add. The lines themselves move, which looks better than a swap.

- `morph-menu` crosses two lines into an X
- `morph-plus` turns a plus into a minus

```html
<button aria-label="Menu" aria-expanded="false">
  <span class="morph-menu"></span>
</button>
```

They take the text color and are 20 pixels wide. Change that with `size-*`, and the lines with `[--ww-line:1.5px]`.

## Timing

A swap takes 150ms, and moving lines take 200ms. Change it with `[--ww-morph-duration:250ms]`.

## Reduced motion

With reduced motion turned on, `morph` only fades, and `morph-menu` and `morph-plus` switch at once.
