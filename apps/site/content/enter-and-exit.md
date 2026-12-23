# Enter and exit

Animate elements as they appear and as they go away, without JavaScript timers.

{{motion}}

## Enter

An entrance runs when an element first appears on the page, or stops being hidden. Combine as many as you like.

```html
<div class="enter-fade enter-rise">
```

| Class                                 | Starts from           |
| ------------------------------------- | --------------------- |
| `enter-fade`                          | Transparent           |
| `enter-rise`                          | Slightly below        |
| `enter-fall`                          | Slightly above        |
| `enter-from-left`, `enter-from-right` | Slightly to that side |
| `enter-scale`                         | 95% size              |
| `enter-blur`                          | A 4px blur            |

## Entrances on page load

For something on screen as the page loads, put its CSS in a `<style>` in the page. With a separate stylesheet the browser sometimes draws first, and then the element simply appears without its entrance.

## Exit

An exit runs when an element closes. Pair it with an entrance, and the element animates both ways.

```html
<div popover class="enter-fade enter-scale exit-fade exit-scale">
```

| Class                           | Ends at               |
| ------------------------------- | --------------------- |
| `exit-fade`                     | Transparent           |
| `exit-rise`                     | Slightly above        |
| `exit-fall`                     | Slightly below        |
| `exit-to-left`, `exit-to-right` | Slightly to that side |
| `exit-scale`                    | 95% size              |
| `exit-blur`                     | A 4px blur            |

Closing means one of these.

- a `popover` that is no longer open
- a `<dialog>` without `open`
- any element with `hidden`
- any element Radix, Base UI or Headless UI is closing

## With Radix, Base UI and Headless UI

Put the same classes on the part that opens. These libraries wait for the exit to finish before they remove it, and so do the shadcn/ui components built on them. The exception is Radix Select, which removes its list at once.

```html
<Dialog.Overlay className="enter-fade exit-fade" />
<Dialog.Content className="enter-fade enter-scale exit-fade exit-scale" />
```

In Headless UI, add its `transition` prop as well.

```html
<DialogPanel transition className="enter-fade enter-scale exit-fade exit-scale">
```

Leave `delay-*` off anything Radix closes, because Radix does not wait for the delay.

If your own code removes an element, as `{open && <div />}` does in React, there is nothing left to animate. Hide it first and remove it when the transition ends.

In Safari a popover or a `<dialog>` with `exit-*` closes at once. Safari does not keep it on top of the page while it leaves. The `dialog`, `drawer` and `toast` [components](/docs/components/) work around that.

## Grow from the trigger

A menu should scale from the button that opened it, not from its own middle. Add an `origin-*` class on the side the button is on.

```html
<div popover class="origin-top-right enter-fade enter-scale">
```

Radix and Base UI work out the side for you. Pass their variable along.

```html
<div class="origin-(--radix-popover-content-transform-origin) enter-fade enter-scale">
<div class="origin-(--transform-origin) enter-fade enter-scale">
```

A dialog in the middle of the screen has no trigger beside it, so leave its origin alone.

## Distance and timing

Movement is `0.5rem` by default. Change it with a spacing value.

```html
<div class="enter-rise enter-distance-8 exit-fall exit-distance-4">
```

Use `full` to travel the element's own height or width, which suits a toast or a drawer of any size.

```html
<div class="enter-rise enter-distance-full exit-fall exit-distance-full">
```

Entrances take 180ms and exits 120ms. Set your own with variables.

```html
<div class="enter-fade exit-fade [--ww-enter-duration:250ms] [--ww-exit-duration:100ms]">
```

## Reduced motion

With reduced motion turned on, fades stay and everything else stops. Nothing slides, scales or blurs, so add `enter-fade` and `exit-fade` to keep a soft change for everyone. The exception is an entrance timed by a `spring-*` class, which becomes instant.
