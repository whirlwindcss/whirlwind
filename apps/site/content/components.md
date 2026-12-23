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

One class for text fields and text areas. A field with `aria-invalid="true"` turns red, and so does one the browser finds wrong after someone fills it in.

```html demo
<div class="grid w-full max-w-sm gap-3">
  <input class="input" type="email" placeholder="you@example.com" aria-label="Email" />
  <input class="input" value="Taken" aria-invalid="true" aria-label="Username" />
  <textarea class="input" placeholder="Notes" aria-label="Notes"></textarea>
</div>
```

{{source-input}}

## Select

A real `<select>`, so phones, keyboards and screen readers know what it is. In Chrome, Edge and Safari 27 the list matches your theme and opens with motion. Other browsers show their own list.

```html demo
<select class="select max-w-xs" aria-label="Plan">
  <option>Free</option>
  <option>Pro</option>
  <option>Team</option>
  <option disabled>Enterprise</option>
</select>
```

For a list that stays open, with `multiple` or `size`, use `input`.

{{source-select}}

## Checkbox

The tick draws itself.

```html demo
<div class="grid">
  <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="checkbox" checked />Weekly report</label>
  <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="checkbox" />Product news</label>
  <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="checkbox" checked disabled />Billing, always on</label>
</div>
```

When only part of a list is picked, set `indeterminate` on the element with JavaScript, and the tick turns into a dash. HTML has no attribute for it. To change the color, write `checked:bg-success indeterminate:bg-success`.

On a phone, a finger can land 12 pixels outside the box. `min-h-11` keeps the rows far enough apart for that.

{{source-checkbox}}

## Radio

Give the radios of one group the same `name`. The arrow keys then move between them.

```html demo
<div class="grid">
  <label class="flex min-h-11 items-center gap-3"><input type="radio" name="billing" class="radio" checked />Pay monthly</label>
  <label class="flex min-h-11 items-center gap-3"><input type="radio" name="billing" class="radio" />Pay yearly</label>
</div>
```

{{source-radio}}

## Slider

A real `<input type="range">`, so the arrow keys work. It takes the text color, so `text-success` makes it green. To change its size, set the knob, as in `[--ww-knob:1rem]`. A height class would cut the knob off.

```html demo
<div class="grid w-full max-w-sm gap-6">
  <input type="range" class="slider" value="60" aria-label="Volume" />
  <input type="range" class="slider text-success" value="30" aria-label="Brightness" />
</div>
```

{{source-slider}}

## File input

```html demo
<input type="file" class="file-input max-w-sm" aria-label="Photo" />
```

{{source-file-input}}

## Field

Puts a label, a control, a hint and an error together. The `data-error` text stays hidden until the browser finds the value wrong, after someone fills it in or tries to send the form, or until you set `aria-invalid="true"` on the control or on the field itself.

```html demo
<div class="field w-full max-w-sm">
  <label for="work-email">Work email</label>
  <input class="input" type="email" id="work-email" required aria-describedby="work-email-hint" />
  <p id="work-email-hint">We only use it for receipts.</p>
  <p role="alert" data-error>Enter an email address, such as you@example.com.</p>
</div>
```

With `role="alert"`, screen readers can read the error out when it appears. Leave it out of `aria-describedby` until something is wrong, because they read hidden text from there too.

For a group of choices, use a `<fieldset>` with a `<legend>`.

```html demo
<fieldset class="field">
  <legend>Send me updates</legend>
  <label><input type="radio" name="updates" class="radio" checked />Every day</label>
  <label><input type="radio" name="updates" class="radio" />Once a week</label>
  <p>You can change this later.</p>
</fieldset>
```

{{source-field}}

## Switch

A checkbox that looks like a switch. With `role="switch"`, screen readers say on and off.

```html demo
<label class="flex items-center gap-3">
  <input type="checkbox" role="switch" class="switch" checked />
  Email me about new comments
</label>
```

Use a switch for a setting that takes effect at once. If people press Save afterwards, use a [checkbox](#checkbox). To change the color, write `checked:bg-success`. For another size, use `scale-125`, since the knob always moves the same distance.

{{source-switch}}

## Tabs

Each tab is a radio button in a label, followed by its panel. The arrow keys move between tabs. In Chrome and Edge the line slides to the one you pick. In other browsers it shrinks on one tab as it grows on the other.

```html demo
<div class="tabs w-full">
  <label><input type="radio" name="project" checked />Overview</label>
  <p>Three people are working on this.</p>

  <label><input type="radio" name="project" />Activity</label>
  <p>Last change was an hour ago.</p>

  <label><input type="radio" name="project" />Settings</label>
  <p>Only owners can change these.</p>
</div>
```

Screen readers announce these as a group of radio buttons. If you need real tabs, use a library such as Radix and put `tabs` on its list. The class styles anything with `role="tab"`. It works on a `<nav>` too, where the link with `aria-current="page"` gets the line.

{{source-tabs}}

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

## Drawer

A dialog that slides in from the side. Everything about `dialog` above holds here too.

```html demo
<button class="btn" command="show-modal" commandfor="cart">Open cart</button>
<button class="btn" command="show-modal" commandfor="share">Share</button>

<dialog id="cart" class="drawer" closedby="any" aria-labelledby="cart-title">
  <h3 id="cart-title" class="font-semibold">Your cart</h3>
  <p class="mt-2 text-sm text-muted">Nothing here yet.</p>
  <form method="dialog" class="mt-6"><button class="btn">Close</button></form>
</dialog>

<dialog id="share" class="drawer drawer-bottom" closedby="any" aria-labelledby="share-title">
  <h3 id="share-title" class="font-semibold">Share this page</h3>
  <p class="mt-2 text-sm text-muted">Anyone with the link can read it.</p>
  <form method="dialog" class="mt-6"><button class="btn w-full">Done</button></form>
</dialog>
```

Add `drawer-start` to open it from the other side, or `drawer-bottom` for a sheet, which suits phones. `closedby="any"` closes it with a click outside, in browsers that know it.

{{source-drawer}}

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

Shows on hover after a short wait, and at once on keyboard focus. Phones have no hover, so it stays closed there and a tap goes straight to the button. Never put anything in it that people need. Point `aria-describedby` at the text so screen readers say it too. Escape does not hide it, which takes a line of JavaScript.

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

## Progress

A real `<progress>`. Leave out `value` when you don’t know how long it will take.

```html demo
<div class="grid w-full max-w-sm gap-4">
  <progress class="progress" value="60" max="100" aria-label="Upload"></progress>
  <progress class="progress text-success" value="100" max="100" aria-label="Backup"></progress>
  <progress class="progress" aria-label="Loading"></progress>
</div>
```

It takes the text color, so `text-success` turns it green.

{{source-progress}}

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

With reduced motion turned on, dialogs, drawers, menus and toasts only fade. The accordion opens at once, and switches and tabs change at once. The skeleton and the progress bar stay still.
