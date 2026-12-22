# Components

Buttons, dialogs, menus and more as single classes, with motion and themes built in. They need no JavaScript.

## Turn them on

Components are off until you import them, so they never clash with a class you already have. They take their colors from your [theme](/docs/themes/).

```css
@import "@whirlwindcss/core";
@import "@whirlwindcss/core/components";
@themes light, dark;
```

Only the ones your files mention end up in your CSS.

## Change anything

Any other class on the element wins, so you never fight a component to restyle it.

```html demo
<button class="btn btn-primary rounded-full px-8">Round and wide</button>
```

If you want to own a component, open “The classes behind it” below, copy the block into your stylesheet and edit it. Give it a name of your own, or remove the import first.

## Button

```html demo
<button class="btn">Default</button>
<button class="btn btn-primary">Save</button>
<button class="btn btn-danger">Delete</button>
<button class="btn btn-ghost">Cancel</button>
```

Add `btn-sm` or `btn-lg` for another size. `btn` works on links too.

```html demo
<button class="btn btn-sm">Small</button>
<button class="btn">Medium</button>
<button class="btn btn-lg">Large</button>
<button class="btn" disabled>Disabled</button>
```

{{source-btn}}

## Badge

```html demo
<span class="badge">Draft</span>
<span class="badge badge-primary">New</span>
<span class="badge badge-success">Paid</span>
<span class="badge badge-warning">Due</span>
<span class="badge badge-danger">Failed</span>
```

{{source-badge}}

## Card

```html demo
<article class="card max-w-sm">
  <h3 class="font-semibold">Weekly report</h3>
  <p class="mt-1 text-sm text-muted">Sent every Monday at nine.</p>
</article>
```

{{source-card}}

## Input

One class for text fields, selects and text areas. A field with `aria-invalid="true"` turns red, and so does one the browser finds wrong after someone fills it in.

```html demo
<div class="grid w-full max-w-sm gap-3">
  <input class="input" type="email" placeholder="you@example.com" aria-label="Email" />
  <input class="input" value="Taken" aria-invalid="true" aria-label="Username" />
  <select class="input" aria-label="Plan"><option>Free</option><option>Pro</option></select>
  <textarea class="input" placeholder="Notes" aria-label="Notes"></textarea>
</div>
```

{{source-input}}

## Dialog

Put `dialog` on a real `<dialog>`. The browser keeps focus inside, closes it with Escape and dims the page behind.

```html demo
<button class="btn" command="show-modal" commandfor="confirm">Delete file</button>

<dialog id="confirm" class="dialog" aria-labelledby="confirm-title">
  <h3 id="confirm-title" class="font-semibold">Delete this file?</h3>
  <p class="mt-2 text-sm text-muted">You can’t undo this.</p>
  <form method="dialog" class="mt-6 flex justify-end gap-3">
    <button class="btn">Cancel</button>
    <button class="btn btn-danger">Delete</button>
  </form>
</dialog>
```

Browsers from before 2026 may not know `command`. For those, open the dialog with `showModal()`.

{{source-dialog}}

## Menu

A `popover` that opens beside its button and closes when you click away.

```html demo
<button class="btn" popovertarget="file-menu">File</button>

<div id="file-menu" popover class="menu">
  <button popovertarget="file-menu">Rename</button>
  <button popovertarget="file-menu">Duplicate</button>
  <hr />
  <button popovertarget="file-menu">Delete</button>
</div>
```

`popovertarget` on an item closes the menu when someone picks it. In browsers that can’t place the menu beside its button, it opens in the middle of the screen. The Tab key moves through the items. If you need the arrow keys as well, use a library such as Radix. This class only styles buttons and links, so style that library’s items yourself.

{{source-menu}}

## Tooltip

Shows on hover after a short wait, and at once on keyboard focus. Point `aria-describedby` at the text so screen readers say it too. Escape does not hide it, which takes a line of JavaScript.

```html demo
<span class="tooltip">
  <button class="btn" aria-describedby="save-tip">Save</button>
  <span id="save-tip" role="tooltip">Saves a new version</span>
</span>
```

{{source-tooltip}}

## Accordion

A `<details>` element that opens smoothly. Give several the same `name` and only one stays open.

```html demo
<div class="w-full">
  <details class="accordion" name="faq" open>
    <summary>Can I change my plan?</summary>
    <p class="pb-4 text-sm text-muted">Yes, at any time. The new price starts with your next bill.</p>
  </details>
  <details class="accordion" name="faq">
    <summary>Do you offer refunds?</summary>
    <p class="pb-4 text-sm text-muted">Yes, within 30 days.</p>
  </details>
</div>
```

Browsers that can’t animate the height open it at once.

{{source-accordion}}

## Toast

A message in the corner that leaves the page usable. This button opens and closes it.

```html demo
<button class="btn" popovertarget="saved">Show or hide</button>

<div id="saved" popover="manual" role="status" class="toast">Changes saved</div>
```

It stays until you close it. To close it by itself, call `hidePopover()` after a few seconds. Some screen readers skip a message that appears together with its box, so for one that must be heard, show the box first and then add the text.

{{source-toast}}

## Skeleton

Holds the place of content that is still loading. Size it like the content.

```html demo
<div class="flex w-full max-w-sm items-center gap-3">
  <div class="skeleton size-10 rounded-full"></div>
  <div class="grid grow gap-2">
    <div class="skeleton h-4 w-1/2"></div>
    <div class="skeleton h-4"></div>
  </div>
</div>
```

{{source-skeleton}}

## Reduced motion

With reduced motion turned on, dialogs, menus and toasts only fade. The accordion opens at once, and the skeleton stays still.
