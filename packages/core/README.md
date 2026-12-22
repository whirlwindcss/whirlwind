# Whirlwind CSS

The CSS framework with motion built in. It reads the Tailwind CSS v4 classes you know and adds entrances, exits, springs, variant grouping and themes. Runs on Bun 1.3 or later.

```css
/* app.css */
@import "@whirlwindcss/core";
@themes light, dark;
```

```sh
bunx whirlwind -i app.css -o dist/app.css --watch
```

```html
<button class="rounded-lg bg-primary px-4 py-2 text-on-primary press hover:(bg-primary/90,shadow-lg)">Save</button>
```

MIT licensed. A separate project, not made by or affiliated with Tailwind Labs. The parts that come from Tailwind CSS are covered by `THIRD_PARTY_TAILWIND_LICENSE`.
