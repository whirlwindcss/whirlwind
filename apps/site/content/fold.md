# Open and close

Open something to the height of its content, and close it again. Useful for filters, form errors and “show more”.

{{fold}}

## Fold

CSS cannot animate a height to `auto`. `fold` gets around that, whatever the content is.

Put `fold` on the element you show and hide, with one plain element inside it to hold the content.

```html
<button aria-expanded="false" aria-controls="more">
  Shipping
</button>

<div id="more" class="fold" hidden>
  <div>
    <p class="p-4">Orders leave within a day.</p>
  </div>
</div>
```

Your script changes `hidden` on one and `aria-expanded` on the other.

```js
button.addEventListener("click", () => {
  more.hidden = !more.hidden;
  button.ariaExpanded = String(!more.hidden);
});
```

`fold` fades by itself, so leave out `enter-*` and `exit-*`.

### Good to know

- Put padding on something inside the plain element, as above. Padding on the plain element itself never folds away.
- `fold` sets `display: grid`, so don’t add another display class.

## With Radix, Base UI and Headless UI

Put `fold` on the part that opens, such as `Collapsible.Content`. It follows the same closed states as [enter and exit](/docs/enter-and-exit/).

## Do you need it?

For a list of questions and answers, use [`accordion`](/docs/components/) instead. It is built on `<details>` and needs no script.

Moving everything below it takes the browser more work than a fade. Keep it to a few elements at a time.

## Timing

It takes 200ms. Change it with a `duration-*` class.

## Reduced motion

With reduced motion turned on, it opens and closes at once.
