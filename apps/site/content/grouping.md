# Variant grouping

Write a variant once and put everything it applies to in parentheses.

## The basics

```html
<!-- before -->
<button class="hover:bg-sky-600 hover:text-white hover:scale-105">

<!-- after -->
<button class="hover:(bg-sky-600,text-white,scale-105)">
```

Separate members with commas and leave out spaces. The group is one class, so it survives anywhere a class name does. The CSS is the same as writing each class out, in the same order.

## Stack and nest

Variants stack in front of a group.

```html
<div class="md:dark:(flex,gap-2)">
```

Groups go inside groups.

```html
<div class="md:(p-4,hover:(bg-sky-500,text-white))">
```

## Commas in values

Commas inside square brackets or parentheses belong to the value, so this is two classes.

```html
<div class="md:(grid-cols-[1fr,auto],gap-4)">
```

## Make a group important

A `!` at the end applies to every member.

```html
<div class="hover:(underline,text-white)!">
```

## Typos

One unknown class drops the whole group, so a mistake is easy to see. The command line says how to fix it.

```text
hover:(bg-sky-600,sclae-105): unknown class "hover:sclae-105", did you mean "hover:scale-105"?
```

## With JavaScript

A group is matched as one string. Tools that merge conflicting Tailwind classes, such as tailwind-merge, do not look inside it. Keep classes you need to override out of groups.
