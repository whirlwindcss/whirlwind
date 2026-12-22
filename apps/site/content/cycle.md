# Cycling text

Show a few short lines in one spot, one after another. No JavaScript.

## Take turns

Put `cycle` on the parent. It works with two to six children.

```html demo
<ul class="cycle text-center">
  <li>Free shipping over $50</li>
  <li>30 days to return it</li>
  <li>Support that answers</li>
</ul>
```

Each line fades up into place while the one before it leaves. They share one spot as big as the largest line, so nothing around them moves.

## How long each line stays

Three seconds, unless you add a time in milliseconds.

```html demo
<p class="cycle-2000 text-center">
  <span>Design</span>
  <span>Build</span>
  <span>Ship</span>
</p>
```

Give people time to read. Two seconds suits a word or two, and a full sentence needs four or five.

## Keep it to text

The lines that are waiting are see-through, not gone, so screen readers read every line once. It also means a link or button in a waiting line could be clicked by accident, so leave those out.

It never stops by itself, so do not put anything there that people must catch.

## Pausing

It pauses while the pointer is over it.

## Reduced motion

With reduced motion turned on, lines fade without moving.
