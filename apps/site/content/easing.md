# Easing

Stronger curves than the browser gives you, as classes.

```html
<div class="transition-transform duration-200 ease-out-quint">
```

## Which one to use

| What happens                      | Class               |
| --------------------------------- | ------------------- |
| Something appears or leaves       | `ease-out-quint`    |
| Something on screen moves         | `ease-in-out-cubic` |
| A drawer or sheet slides in       | `ease-drawer`       |
| A color changes on hover          | `ease-[ease]`       |
| Something turns at a steady speed | `ease-linear`       |

Entrances, exits, `press` and `morph` already use `ease-out-quint`, so they need no easing class.

Avoid `ease-in` for interfaces. It starts slowly, so the page feels late to respond.

## All curves

Each list runs from gentle to strong.

| Ease out         | Ease in and out     |
| ---------------- | ------------------- |
| `ease-out-quad`  | `ease-in-out-quad`  |
| `ease-out-cubic` | `ease-in-out-cubic` |
| `ease-out-quart` | `ease-in-out-quart` |
| `ease-out-quint` | `ease-in-out-quint` |
| `ease-out-expo`  | `ease-in-out-expo`  |
| `ease-out-circ`  | `ease-in-out-circ`  |

## How long

| What                | Duration     |
| ------------------- | ------------ |
| Button feedback     | 100 to 150ms |
| Tooltips and menus  | 150 to 250ms |
| Dialogs and drawers | 200 to 300ms |

Skip the animation for anything people do a hundred times a day, and for anything started from the keyboard.

## Change the default

`ease-out` and `ease-in-out` match Tailwind, so existing projects look the same. Point them at a stronger curve in your theme if you like.

```css
@theme {
  --ease-out: var(--ease-out-quint);
  --ease-in-out: var(--ease-in-out-cubic);
}
```
