type Look = { page: string; primary: string; accent: string };
type Pace = { enter: number; exit: number; travel: number; press: number };

/** How a theme moves. All of them stay quick, and leaving is always faster than arriving. */
export const PACE = {
  steady: { enter: 180, exit: 120, travel: 0.5, press: 0.97 },
  brisk: { enter: 140, exit: 100, travel: 0.375, press: 0.98 },
  gusty: { enter: 160, exit: 110, travel: 0.875, press: 0.95 },
  drifting: { enter: 240, exit: 150, travel: 0.625, press: 0.97 },
} satisfies Record<string, Pace>;

const theme = ({ page, primary, accent }: Look, pace: Pace): Record<string, string> => ({
  "--color-page": `oklch(${page})`,
  "--color-primary": `oklch(${primary})`,
  "--color-accent": `oklch(${accent})`,
  "--ww-enter-duration": `${pace.enter}ms`,
  "--ww-exit-duration": `${pace.exit}ms`,
  "--ww-enter-distance": `${pace.travel}rem`,
  "--ww-exit-distance": `${pace.travel}rem`,
  "--ww-press-scale": `${pace.press}`,
});

/**
 * The themes that ship with Whirlwind: light, dark, and twenty named after real
 * winds. Each is three colors and a pace. `derive` works out the other colors
 * and keeps them readable.
 */
export const BUILT_IN: Record<string, Record<string, string>> = {
  light: theme({ page: "1 0 0", primary: "0.53 0.22 268", accent: "0.8 0.16 70" }, PACE.steady),
  dark: theme({ page: "0.29 0.024 274", primary: "0.76 0.13 268", accent: "0.83 0.14 72" }, PACE.steady),
  // A light sea wind: sky and coral.
  breeze: theme({ page: "0.965 0.024 215", primary: "0.57 0.2 28", accent: "0.5 0.11 225" }, PACE.drifting),
  // The gentle west wind of spring: new leaves and violets.
  zephyr: theme({ page: "0.965 0.034 145", primary: "0.46 0.17 300", accent: "0.82 0.17 125" }, PACE.drifting),
  // Cold and clear over Provence: cobalt shutters on lavender fields.
  mistral: theme({ page: "0.952 0.022 290", primary: "0.47 0.21 264", accent: "0.75 0.14 85" }, PACE.brisk),
  // Melts the snow in a day: grey ice and rust.
  chinook: theme({ page: "0.945 0.008 250", primary: "0.5 0.14 40", accent: "0.6 0.1 220" }, PACE.gusty),
  // Brings low cloud to Gibraltar: pale citrus and deep sea green.
  levanter: theme({ page: "0.968 0.045 110", primary: "0.43 0.085 185", accent: "0.68 0.19 38" }, PACE.steady),
  // Saharan dust haze: pink sky and indigo cloth.
  harmattan: theme({ page: "0.925 0.036 30", primary: "0.41 0.15 280", accent: "0.62 0.15 55" }, PACE.drifting),
  // Cold and dry over the Pyrenees: white, black and one red.
  tramontane: theme({ page: "1 0 0", primary: "0.2 0 0", accent: "0.58 0.22 27" }, PACE.brisk),
  // Clears the summer sky over the Aegean: whitewash, blue doors and bougainvillea.
  meltemi: theme({ page: "0.975 0.012 240", primary: "0.5 0.17 252", accent: "0.6 0.22 355" }, PACE.steady),
  // Warm from the south: honey and ripe figs.
  ostro: theme({ page: "0.955 0.05 90", primary: "0.42 0.14 345", accent: "0.66 0.15 60" }, PACE.drifting),
  // Warms the Alpine valleys: rose light on dark pines.
  foehn: theme({ page: "0.955 0.025 5", primary: "0.42 0.09 155", accent: "0.65 0.19 15" }, PACE.drifting),
  // Sudden, over open water: green-grey sky and a signal flare.
  squall: theme({ page: "0.33 0.026 190", primary: "0.86 0.19 118", accent: "0.73 0.17 30" }, PACE.gusty),
  // Rain season: wet teal and marigold.
  monsoon: theme({ page: "0.27 0.052 200", primary: "0.8 0.16 68", accent: "0.75 0.15 350" }, PACE.gusty),
  // Hot off the desert: red earth, sand and turquoise.
  sirocco: theme({ page: "0.27 0.055 28", primary: "0.83 0.1 80", accent: "0.76 0.11 190" }, PACE.drifting),
  // Icy, off the mountains: deep blue and pale ice.
  bora: theme({ page: "0.25 0.07 262", primary: "0.87 0.09 205", accent: "0.74 0.16 325" }, PACE.brisk),
  // Rolls over the grasslands: wine and dry grass.
  pampero: theme({ page: "0.26 0.055 350", primary: "0.84 0.14 105", accent: "0.75 0.14 20" }, PACE.gusty),
  // Falls from the mountains to the fjords: evergreen and northern lights.
  williwaw: theme({ page: "0.25 0.04 160", primary: "0.85 0.16 158", accent: "0.78 0.13 305" }, PACE.gusty),
  // Over volcanic islands: warm black rock and hibiscus.
  kona: theme({ page: "0.32 0.03 35", primary: "0.75 0.17 5", accent: "0.82 0.14 165" }, PACE.drifting),
  // Dry and fast through the California hills: charcoal and embers.
  diablo: theme({ page: "0.21 0.008 60", primary: "0.74 0.18 50", accent: "0.86 0.16 92" }, PACE.brisk),
  // A blizzard on the steppe: black, white and nothing else.
  buran: theme({ page: "0.18 0 0", primary: "0.97 0 0", accent: "0.75 0 0" }, PACE.brisk),
  // The eye of the storm: almost black, with one electric color.
  typhoon: theme({ page: "0.15 0.012 285", primary: "0.72 0.18 295", accent: "0.85 0.16 165" }, PACE.brisk),
};
