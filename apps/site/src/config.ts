import core from "../../../packages/core/package.json";

export const SITE = {
  version: core.version,
  /** Where the site lives. Preview images need a whole address, so they are left out until SITE_URL is set. */
  url: (process.env.SITE_URL ?? "").replace(/\/$/, ""),
  repo: "https://github.com/whirlwindcss/whirlwind",
  /** Results of packages/core/tests/coverage.ts and variant-coverage.ts, which CI runs on pull requests and on main. */
  parity: { tailwind: "4.3.5", classes: "23,286", variants: "359" },
};

type NavItem = { slug: string; title: string };
export type NavGroup = { title: string; items: NavItem[] };

/** Guides in reading order. Each slug is a file in content/. */
export const GUIDES: NavGroup[] = [
  {
    title: "Start",
    items: [
      { slug: "installation", title: "Installation" },
      { slug: "vite", title: "Vite" },
      { slug: "nextjs", title: "Next.js and PostCSS" },
      { slug: "motion-for-tailwind", title: "Motion for Tailwind" },
      { slug: "moving-from-tailwind", title: "Moving from Tailwind" },
      { slug: "compatibility", title: "Compatibility" },
    ],
  },
  {
    title: "What Whirlwind adds",
    items: [
      { slug: "grouping", title: "Variant grouping" },
      { slug: "easing", title: "Easing" },
      { slug: "springs", title: "Springs" },
      { slug: "enter-and-exit", title: "Enter and exit" },
      { slug: "fold", title: "Open and close" },
      { slug: "scroll", title: "Scroll motion" },
      { slug: "hover", title: "Hover without flicker" },
      { slug: "press-and-stagger", title: "Press and stagger" },
      { slug: "icon-morphs", title: "Icon morphs" },
      { slug: "cycle", title: "Cycling text" },
      { slug: "components", title: "Components" },
      { slug: "themes", title: "Themes" },
    ],
  },
  {
    title: "Setup",
    items: [
      { slug: "theme", title: "Theme variables and CSS" },
      { slug: "sources", title: "Where classes are found" },
      { slug: "cli", title: "Command line" },
      { slug: "ai", title: "AI tools" },
    ],
  },
];
