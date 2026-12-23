/** Names people and AI tools reach for out of habit, and what they are called here. */
type Habit = [pattern: RegExp, instead: string];

const SIDES_IN: Record<string, string> = { top: "enter-fall", bottom: "enter-rise", left: "enter-from-left", right: "enter-from-right" };
const SIDES_OUT: Record<string, string> = { top: "exit-rise", bottom: "exit-fall", left: "exit-to-left", right: "exit-to-right" };
const sides = (map: Record<string, string>, pattern: (side: string) => string): Habit[] =>
  Object.entries(map).map(([side, instead]) => [new RegExp(`^${pattern(side)}$`), instead]);

const HABITS: Habit[] = [
  // tw-animate-css and tailwindcss-animate, which shadcn/ui is written with.
  [/^fade-in(-\d+)?$/, "enter-fade"],
  [/^fade-out(-\d+)?$/, "exit-fade"],
  [/^zoom-in(-\d+)?$/, "enter-scale"],
  [/^zoom-out(-\d+)?$/, "exit-scale"],
  ...sides(SIDES_IN, (side) => `slide-in-from-${side}(-.+)?`),
  ...sides(SIDES_OUT, (side) => `slide-out-to-${side}(-.+)?`),
  // Keyframe names that every tutorial makes up.
  [/^animate-(fade|fade-?in|fadeIn|appear)$/, "enter-fade"],
  [/^animate-(slide-?up|slide-?in-?up|fade-?up|fade-?in-?up|slideUp|fadeInUp)$/, "enter-fade enter-rise"],
  [/^animate-(slide-?down|fade-?down|fade-?in-?down|slideDown|fadeInDown)$/, "enter-fade enter-fall"],
  [/^animate-(scale-?in|zoom-?in|pop|pop-?in|scaleIn)$/, "enter-fade enter-scale"],
  // Near misses on Whirlwind's own names.
  [/^enter-(up|slide-up|slide|from-bottom)$/, "enter-rise"],
  [/^enter-(down|slide-down|from-top)$/, "enter-fall"],
  [/^enter-(left|slide-left|to-right)$/, "enter-from-left"],
  [/^enter-(right|slide-right|to-left)$/, "enter-from-right"],
  [/^enter-(zoom|grow|pop)$/, "enter-scale"],
  [/^exit-(up|slide-up|to-top)$/, "exit-rise"],
  [/^exit-(down|slide-down|slide|to-bottom)$/, "exit-fall"],
  [/^exit-left$/, "exit-to-left"],
  [/^exit-right$/, "exit-to-right"],
  [/^exit-(zoom|shrink)$/, "exit-scale"],
  // Tailwind v3.
  [/^flex-shrink(-\d+)?$/, "shrink$1"],
  [/^flex-grow(-\d+)?$/, "grow$1"],
  [/^overflow-ellipsis$/, "text-ellipsis"],
  [/^decoration-(slice|clone)$/, "box-decoration-$1"],
  // Color names from shadcn/ui and daisyUI.
  [/^([a-z-]+)-(?:background|base-100)(\/.+)?$/, "$1-page$2"],
  [/^([a-z-]+)-(?:foreground|base-content|card-foreground|popover-foreground)(\/.+)?$/, "$1-ink$2"],
  [/^([a-z-]+)-(?:card|popover)(\/.+)?$/, "$1-raised$2"],
  [/^([a-z-]+)-(?:muted-foreground)(\/.+)?$/, "$1-muted$2"],
  [/^([a-z-]+)-(?:secondary|base-200)(\/.+)?$/, "$1-surface$2"],
  [/^([a-z-]+)-(?:border|input|base-300)(\/.+)?$/, "$1-line$2"],
  [/^([a-z-]+)-(primary|accent)-(?:foreground|content)(\/.+)?$/, "$1-on-$2$3"],
  [/^([a-z-]+)-(?:destructive|error)-(?:foreground|content)(\/.+)?$/, "$1-on-danger$2"],
  [/^([a-z-]+)-(?:destructive|error)(\/.+)?$/, "$1-danger$2"],
  // Components from daisyUI and Bootstrap.
  [/^btn-(outline|secondary|default|neutral)$/, "btn"],
  [/^btn-(link|soft|text)$/, "btn-ghost"],
  [/^btn-(xs|small)$/, "btn-sm"],
  [/^btn-(xl|large)$/, "btn-lg"],
  [/^modal(-box)?$/, "dialog"],
  [/^dropdown(-content|-menu)?$/, "menu"],
  [/^(input-bordered|form-control|textarea)$/, "input"],
  [/^(select-bordered|form-select)$/, "select"],
  [/^(toggle|form-switch)$/, "switch"],
  [/^form-checkbox$/, "checkbox"],
  [/^form-radio$/, "radio"],
  [/^(range|form-range)$/, "slider"],
  [/^file-input-bordered$/, "file-input"],
  [/^(fieldset|form-group)$/, "field"],
  [/^(sheet|offcanvas|drawer-(?:end|right|side))$/, "drawer"],
  [/^(offcanvas-start|drawer-left)$/, "drawer drawer-start"],
  [/^(tablist|tab-list|nav-tabs)$/, "tabs"],
  [/^progress-bar$/, "progress"],
];

const OPACITY = /^(bg|text|border|ring|divide|placeholder)-opacity-(\d+)$/;

export type Hint = { instead: string } | { advice: string } | null;

/** What to write in place of an unknown class. `known` keeps it from offering another unknown one. */
export function hint(base: string, known: (name: string) => boolean): Hint {
  if (base === "animate-in") return { advice: "Remove it. enter-fade and enter-rise work without a base class." };
  if (base === "animate-out") return { advice: "Remove it. exit-fade and exit-fall work without a base class." };
  if (base === "form-check-input" && known("checkbox")) return { advice: "Use checkbox or radio." };
  const opacity = OPACITY.exec(base);
  if (opacity) return { advice: `Put the opacity on the color, like ${opacity[1]}-black/${opacity[2]}.` };
  // The most exact pattern is the one that leaves the least for the property name in front.
  for (const [pattern, instead] of HABITS) {
    if (!pattern.test(base)) continue;
    const name = base.replace(pattern, instead);
    if (name.split(" ").every(known)) return { instead: name };
  }
  return null;
}
