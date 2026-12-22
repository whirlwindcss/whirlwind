# Installation

Add Whirlwind to a project and build your first stylesheet. You need Bun 1.3 or later.

## Install the package

```sh
bun add -d @whirlwindcss/core
```

## Import it in your CSS

Create `app.css`. This one line brings in the theme, the base styles and every class.

```css
@import "@whirlwindcss/core";
```

## Build

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

Whirlwind reads the HTML, JavaScript, TypeScript, Vue, Svelte, Astro, Markdown and template files under the current folder, finds the classes you use, and writes only their CSS. Leave out `--watch` for a single build, and add `--minify` for production.

## Use it

```html
<link rel="stylesheet" href="dist/app.css" />

<button class="rounded-lg bg-sky-600 px-4 py-2 text-white press hover:(bg-sky-700,shadow-lg)">
  Save
</button>
```

## Install from source

Clone the repo and link the package once.

```sh
git clone https://github.com/whirlwindcss/whirlwind.git
cd whirlwind
bun install
cd packages/core
bun link
```

Then link it into your own project.

```sh
bun link @whirlwindcss/core
```

The import and build steps above work the same from there.
