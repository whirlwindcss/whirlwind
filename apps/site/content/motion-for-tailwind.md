# Motion for Tailwind

Keep Tailwind CSS v4 and add Whirlwind’s motion classes to it. It takes one import, and nothing else in your project changes.

## Add it

```sh
npm install -D @whirlwindcss/core
```

Put the import after Tailwind’s.

```css
@import "tailwindcss";
@import "@whirlwindcss/core/motion.css";
```

It is a plain stylesheet, so it works with Tailwind’s Vite plugin, PostCSS plugin and command. There is no config file and no JavaScript.

## Use it

```html
<button class="rounded-lg bg-blue-600 px-4 py-2 text-white press">Save</button>

<div popover class="enter-fade enter-scale exit-fade exit-scale">Saved</div>

<ul class="stagger-30">
  <li class="enter-fade enter-rise">One</li>
  <li class="enter-fade enter-rise">Two</li>
</ul>
```

Tailwind’s variants work with all of them, as in `md:enter-rise`. Its `duration-*` and `ease-*` set the timing of entrances, exits, `press` and `fold`, as in `enter-fade duration-200`.

## What you get

- [Entrances and exits](/docs/enter-and-exit/), `enter-*` and `exit-*`
- [Press and stagger](/docs/press-and-stagger/), `press` and `stagger-*`
- [Open and close](/docs/fold/), `fold`
- [Icon morphs](/docs/icon-morphs/), `morph`, `morph-menu` and `morph-plus`
- [Scroll motion](/docs/scroll/), `scroll-reveal`, `scroll-drift-*` and the rest
- [Cycling text](/docs/cycle/), `cycle`
- [Springs](/docs/springs/), `spring`, `spring-soft`, `spring-snappy` and `spring-bouncy`
- [Easing curves](/docs/easing/), such as `ease-out-quint`

Tailwind writes the CSS for the classes you use, plus a few small keyframes that are always there. A test compiles every one of them with Tailwind and with Whirlwind, and compares the CSS.

## What needs all of Whirlwind

- [Themes](/docs/themes/) and [components](/docs/components/)
- [Variant grouping](/docs/grouping/), as in `hover:(bg-sky-600,text-white)`
- Springs with your own numbers, such as `spring-[0.3,400ms]` or `spring-bouncy/500`

When you want those, [move over](/docs/moving-from-tailwind/). The motion import can stay where it is.

## Take it out

Remove the import and the package. The classes then do nothing, and the rest of your page stays the same.
