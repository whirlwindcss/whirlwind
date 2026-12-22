# Springs

Make a transition speed up and settle like something real. One class sets both the curve and how long it takes.

{{tuner}}

## Presets

Add a spring next to a `transition-*` class.

```html
<div class="transition-transform spring-bouncy hover:scale-110">
```

| Class           | Bounce | Duration |
| --------------- | ------ | -------- |
| `spring`        | 0      | 250ms    |
| `spring-soft`   | 0      | 300ms    |
| `spring-snappy` | 0.15   | 180ms    |
| `spring-bouncy` | 0.3    | 300ms    |

Bounce 0 settles without passing its target. Higher numbers overshoot more, up to 0.9.

## Your own numbers

Keep a preset's bounce and change its duration in milliseconds.

```html
<div class="transition-transform spring-bouncy/500">
```

Or set both, bounce first.

```html
<div class="transition-transform spring-[0.4,600ms]">
```

## Theme tokens

Change a preset, or add one, in your theme.

```css
@theme {
  --spring-bouncy: 0.25;
  --spring-bouncy--duration: 250ms;

  /* adds spring-wobbly */
  --spring-wobbly: 0.5;
  --spring-wobbly--duration: 600ms;
}
```

A new preset needs both lines.

## Limits

The curve is a CSS `linear()` easing worked out at build time. If a transition is interrupted halfway, the browser starts the curve again from where the element is, and does not carry its speed over. That is fine for hovers and toggles, and noticeable for things that follow a drag.

With reduced motion turned on, springs jump straight to the end. An element closing with `exit-fade` still fades.
