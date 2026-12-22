# Installation

Three steps from an empty folder to a page that moves. You need Bun 1.3 or later. Using Vite? Follow the [Vite guide](/docs/vite/) instead.

## 1. Install the package

New to Bun? [Install it](https://bun.com/docs/installation) first.

```sh
bun add -d @whirlwindcss/core
```

## 2. Create your stylesheet

Save this as `app.css`. The import brings in every class, and the second line turns on a light and a dark theme.

```css
@import "@whirlwindcss/core";
@themes light, dark;
```

## 3. Use it on a page

Save this as `index.html`.

```html
<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="dist/app.css" />
  </head>
  <body class="grid min-h-screen place-items-center bg-page">
    <button
      class="rounded-lg bg-primary px-4 py-2
             text-on-primary press"
    >
      Press me
    </button>
  </body>
</html>
```

Build the CSS, then open the page and press the button.

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

## How it works

Whirlwind looks through the files in your project, finds the classes you use, and writes only their CSS. With `--watch` it does that again each time you save.

For production, drop `--watch` and add `--minify`.

```sh
bunx whirlwind -i app.css -o dist/app.css --minify
```

## Where to go next

- [Enter and exit](/docs/enter-and-exit/) to animate things in and out
- [Themes](/docs/themes/) to change every color at once
- [Variant grouping](/docs/grouping/) to write shorter class names
- [Moving from Tailwind](/docs/moving-from-tailwind/) if you already have a project
