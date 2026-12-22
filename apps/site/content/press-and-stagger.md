# Press and stagger

A small response for buttons, and a delay between items in a list.

{{press}}

{{stagger}}

## Press

`press` scales an element to 97% while it is held down.

```html
<button class="press">Save</button>
```

With a mouse it also sets `will-change`, so the text does not jump as the press starts and ends. If you shrink text with other classes and see that jump, add `will-change-transform` to the element that shrinks. Leave it off anything that grows, because it makes larger text blurry.

The button looks smaller but its hit area does not shrink, so a press on the very edge still counts. That uses the element’s `::after` while it is held. Elements with `after:`, `overflow-` or `truncate` classes are left as they are, so there the outer pixels do not count.

Change the amount with a variable. Closer to 1 is subtler.

```html
<button class="press [--ww-press-scale:0.94]">Save</button>
```

## Stagger

`stagger-30` goes on the parent and delays each child 30ms more than the one before it. The children need their own transition or entrance.

```html
<ul class="stagger-30">
  <li class="enter-fade enter-rise">One</li>
  <li class="enter-fade enter-rise">Two</li>
  <li class="enter-fade enter-rise">Three</li>
</ul>
```

Keep the step between 30 and 80 milliseconds. Anything longer soon feels slow.

### Good to know

- With a mouse, `will-change` puts a pressable element on its own layer. Give a sticky header a `z-*` class so buttons scroll under it, and add `will-change-auto` to a pressable card that holds a tooltip or a dropdown, or that also grows on hover.
- Put hover effects on an element inside each child. On the child itself, the delay also applies when the pointer leaves.
- Older browsers stagger the first ten children and show the rest without a delay.

## Reduced motion

With reduced motion turned on, nothing scales, and staggered items fade in together.

## Combine them

`press`, `enter-*` and `exit-*` share one transition, so they work together on the same element.

```html
<button class="enter-fade press">Save</button>
```

A `transition-*` class on the same element replaces that shared transition, except while an `exit-*` class is closing it. If you also need to animate a color, write the list yourself, as in `transition-[opacity,translate,scale,background-color]`.
