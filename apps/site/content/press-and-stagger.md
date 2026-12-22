# Press and stagger

A small response for buttons, and a delay between items in a list.

{{press}}

{{stagger}}

## Press

`press` scales an element to 97% while it is held down.

```html
<button class="press">Save</button>
```

Change the amount with a variable, as in `[--ww-press-scale:0.94]`.

## Stagger

`stagger-30` goes on the parent and delays each child 30ms more than the one before it. The children need their own transition or entrance.

```html
<ul class="stagger-30">
  <li class="enter-fade enter-rise">One</li>
  <li class="enter-fade enter-rise">Two</li>
  <li class="enter-fade enter-rise">Three</li>
</ul>
```

Browsers without `sibling-index()` stagger the first ten children, and the rest have no delay.

A child that is hovered, focused, pressed or closed answers straight away. The delay does apply again when that ends, so put hover effects on an element inside the child. Keep the step between 30 and 80 milliseconds, since longer lists soon feel slow.

## Reduced motion

With reduced motion turned on, nothing scales, and staggered items fade in together.

## Combine them

`press`, `enter-*` and `exit-*` share one transition, so they work together on the same element.

```html
<button class="enter-fade press">Save</button>
```

A `transition-*` class on the same element replaces that shared transition, except while an `exit-*` class is closing it. If you also need to animate a colour, write the list yourself, as in `transition-[opacity,translate,scale,background-color]`.
