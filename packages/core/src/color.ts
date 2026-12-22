/** A color as OKLCH, where lightness steps look even and hue survives mixing. Lightness and alpha run 0 to 1. */
export type Color = { l: number; c: number; h: number; a: number };
type Triple = [number, number, number];

const RADIANS = Math.PI / 180;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

const toLinear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

function fromSrgb([r, g, b]: Triple, a: number): Color {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const y = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(z, y) / RADIANS + 360) % 360;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(y, z), h, a };
}

/** Linear sRGB. Channels outside 0 to 1 are colors an sRGB screen cannot show. */
function toLinearSrgb({ l, c, h }: Color): Triple {
  const [y, z] = [c * Math.cos(h * RADIANS), c * Math.sin(h * RADIANS)];
  const p = (l + 0.3963377774 * y + 0.2158037573 * z) ** 3;
  const q = (l - 0.1055613458 * y - 0.0638541728 * z) ** 3;
  const r = (l - 0.0894841775 * y - 1.291485548 * z) ** 3;
  return [
    4.0767416621 * p - 3.3077115913 * q + 0.2309699292 * r,
    -1.2684380046 * p + 2.6097574011 * q - 0.3413193965 * r,
    -0.0041960863 * p - 0.7034186147 * q + 1.707614701 * r,
  ];
}

function fromHsl(h: number, s: number, l: number): Triple {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

/** `50%` of `whole`, or a plain number. NaN when it is neither. */
const amount = (text: string, whole: number) =>
  /^-?[\d.]+%$/.test(text) ? (Number.parseFloat(text) / 100) * whole : /^-?[\d.]+(deg)?$/.test(text) ? Number.parseFloat(text) : Number.NaN;

function parseHex(hex: string): Color | null {
  if (!/^([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(hex)) return null;
  const full = hex.length < 6 ? hex.replace(/./g, "$&$&") : hex;
  const [r, g, b, a = 1] = (full.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16) / 255);
  return fromSrgb([r, g, b], a);
}

/** Hex, rgb(), hsl() and oklch(). Null for anything else. */
export function parseColor(input: string): Color | null {
  const text = input.trim();
  if (text.startsWith("#")) return parseHex(text.slice(1));
  const match = /^(rgb|hsl|oklch)a?\(([^()]+)\)$/i.exec(text);
  if (!match) return null;
  const parts = match[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.length > 4) return null;
  const a = parts[3] === undefined ? 1 : amount(parts[3], 1);
  const [x, y, z] = parts;
  let color: Color;
  if (match[1].toLowerCase() === "rgb") color = fromSrgb([amount(x, 255) / 255, amount(y, 255) / 255, amount(z, 255) / 255], a);
  else if (match[1].toLowerCase() === "hsl")
    color = fromSrgb(fromHsl(amount(x, 360), Number.parseFloat(y) / 100, Number.parseFloat(z) / 100), a);
  else color = { l: amount(x, 1), c: amount(y, 0.4), h: amount(z, 360), a };
  return Object.values(color).some(Number.isNaN) ? null : color;
}

const round = (value: number, digits: number) => Number(value.toFixed(digits));

export function formatColor({ l, c, h, a }: Color): string {
  return `oklch(${round(l, 3)} ${round(c, 3)} ${round(h, 1)}${a < 1 ? ` / ${round(a, 2)}` : ""})`;
}

function luminance(color: Color): number {
  const [r, g, b] = toLinearSrgb(color).map(clamp);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio, 1 to 21. Ignores alpha. */
export function contrast(one: Color, two: Color): number {
  const [dark, light] = [luminance(one), luminance(two)].sort((a, z) => a - z);
  return (light + 0.05) / (dark + 0.05);
}
