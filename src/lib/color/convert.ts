/**
 * Colour conversions. sRGB hex strings (`#rrggbb`, lower case) are the
 * canonical form used across the app; OKLCH is used for all colour maths.
 */

export type RGB = { r: number; g: number; b: number }; // 0–255
export type HSL = { h: number; s: number; l: number }; // h 0–360, s/l 0–100
export type HSV = { h: number; s: number; v: number }; // h 0–360, s/v 0–100
export type OKLab = { l: number; a: number; b: number };
export type OKLCH = { l: number; c: number; h: number }; // l 0–1, c 0–~0.4, h 0–360

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const mod360 = (h: number) => ((h % 360) + 360) % 360;

/** Accepts `abc`, `#abc`, `aabbcc`, `#aabbcc` (any case). Returns `#aabbcc` or null. */
export function normalizeHex(input: string): string | null {
  const s = input.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(s)) return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`;
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  return null;
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const to = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h: mod360(h), s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HSL): RGB {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const hp = mod360(h) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = ln - c / 2;
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }
  return { h: mod360(h), s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

export function hsvToRgb({ h, s, v }: HSV): RGB {
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const c = vn * sn;
  const hp = mod360(h) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const m = vn - c;
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/** sRGB channel (0–1) to linear light. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Linear light to sRGB channel (0–1, unclamped). */
export function linearToSrgb(c: number): number {
  const a = Math.abs(c);
  const v = a <= 0.0031308 ? a * 12.92 : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
  return c < 0 ? -v : v;
}

export function rgbToLinear({ r, g, b }: RGB): [number, number, number] {
  return [srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255)];
}

export function linearToRgb([r, g, b]: [number, number, number]): RGB {
  return {
    r: clamp(linearToSrgb(r), 0, 1) * 255,
    g: clamp(linearToSrgb(g), 0, 1) * 255,
    b: clamp(linearToSrgb(b), 0, 1) * 255,
  };
}

// OKLab, Björn Ottosson (https://bottosson.github.io/posts/oklab/)
export function linearToOklab([r, g, b]: [number, number, number]): OKLab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function oklabToLinear({ l, a, b }: OKLab): [number, number, number] {
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

export function rgbToOklab(rgb: RGB): OKLab {
  return linearToOklab(rgbToLinear(rgb));
}

export function oklabToOklch({ l, a, b }: OKLab): OKLCH {
  const c = Math.sqrt(a * a + b * b);
  return { l, c, h: c < 1e-5 ? 0 : mod360((Math.atan2(b, a) * 180) / Math.PI) };
}

export function oklchToOklab({ l, c, h }: OKLCH): OKLab {
  const rad = (h * Math.PI) / 180;
  return { l, a: c * Math.cos(rad), b: c * Math.sin(rad) };
}

export function rgbToOklch(rgb: RGB): OKLCH {
  return oklabToOklch(rgbToOklab(rgb));
}

const GAMUT_EPS = 1e-4;
function inGamut([r, g, b]: [number, number, number]): boolean {
  return (
    r >= -GAMUT_EPS && r <= 1 + GAMUT_EPS && g >= -GAMUT_EPS && g <= 1 + GAMUT_EPS && b >= -GAMUT_EPS && b <= 1 + GAMUT_EPS
  );
}

/**
 * OKLCH to sRGB. Colours outside the sRGB gamut are mapped back in by lowering
 * chroma (lightness and hue are preserved), which avoids the hue shifts that
 * plain channel clipping causes.
 */
export function oklchToRgb(input: OKLCH): RGB {
  const l = clamp(input.l, 0, 1);
  const h = mod360(input.h);
  const c = Math.max(0, input.c);
  let lin = oklabToLinear(oklchToOklab({ l, c, h }));
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklabToLinear(oklchToOklab({ l, c: mid, h })))) lo = mid;
      else hi = mid;
    }
    lin = oklabToLinear(oklchToOklab({ l, c: lo, h }));
  }
  return linearToRgb(lin);
}

export const hexToOklch = (hex: string): OKLCH => rgbToOklch(hexToRgb(hex));
export const hexToOklab = (hex: string): OKLab => rgbToOklab(hexToRgb(hex));
export const oklchToHex = (c: OKLCH): string => rgbToHex(oklchToRgb(c));
export const hexToHsl = (hex: string): HSL => rgbToHsl(hexToRgb(hex));
export const hslToHex = (c: HSL): string => rgbToHex(hslToRgb(c));
export const hexToHsv = (hex: string): HSV => rgbToHsv(hexToRgb(hex));
export const hsvToHex = (c: HSV): string => rgbToHex(hsvToRgb(c));

/** Euclidean distance in OKLab, a reasonable perceptual difference (≈ ΔE OK). */
export function deltaE(a: string, b: string): number {
  const x = hexToOklab(a);
  const y = hexToOklab(b);
  return Math.sqrt((x.l - y.l) ** 2 + (x.a - y.a) ** 2 + (x.b - y.b) ** 2);
}

/** Mix two colours in OKLab. `t` = 0 returns `a`, 1 returns `b`. */
export function mix(a: string, b: string, t = 0.5): string {
  const x = hexToOklab(a);
  const y = hexToOklab(b);
  const lab = { l: x.l + (y.l - x.l) * t, a: x.a + (y.a - x.a) * t, b: x.b + (y.b - x.b) * t };
  return rgbToHex(oklchToRgb(oklabToOklch(lab)));
}

const round = (n: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

export type Notation = "hex" | "rgb" | "hsl" | "oklch";

export function formatRgb(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r} ${g} ${b})`;
}

export function formatHsl(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  // One decimal: whole numbers gave a slightly different colour for nine out of ten inputs.
  return `hsl(${round(h, 1)} ${round(s, 1)}% ${round(l, 1)}%)`;
}

export function formatOklch(hex: string): string {
  const { l, c, h } = hexToOklch(hex);
  // Enough digits to give back exactly the colour on screen (three were up to 15/255 off near the gamut edge).
  return `oklch(${round(l, 5)} ${round(c, 5)} ${round(c < 0.0005 ? 0 : h, 2)})`;
}

export function formatColor(hex: string, notation: Notation): string {
  switch (notation) {
    case "rgb":
      return formatRgb(hex);
    case "hsl":
      return formatHsl(hex);
    case "oklch":
      return formatOklch(hex);
    default:
      return hex.toUpperCase();
  }
}

/**
 * Parses a CSS-like colour string: hex, `rgb()`, `hsl()` or `oklch()` (comma or
 * space separated, alpha ignored). Returns canonical hex or null.
 */
export function parseColor(input: string): string | null {
  const s = input.trim().toLowerCase();
  // Hex with an alpha part (#f008, #ff000080): the alpha is dropped, palettes are opaque.
  const alphaHex = /^#?([0-9a-f]{4}|[0-9a-f]{8})$/i.exec(s);
  if (alphaHex) return normalizeHex(alphaHex[1].length === 4 ? alphaHex[1].slice(0, 3) : alphaHex[1].slice(0, 6));
  const hex = normalizeHex(s);
  if (hex) return hex;
  const m = s.match(/^(rgba?|hsla?|oklch)\(([^)]+)\)$/);
  if (!m) return null;
  const parts = m[2]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .slice(0, 3);
  if (parts.length < 3) return null;
  const num = (p: string, pctScale: number) => (p.endsWith("%") ? (parseFloat(p) / 100) * pctScale : parseFloat(p));
  // A hue may carry a unit: 0.5turn, 3.14rad and 200grad are all 180 degrees.
  const angle = (p: string) => {
    const n = parseFloat(p);
    if (p.endsWith("turn")) return n * 360;
    if (p.endsWith("grad")) return n * 0.9;
    if (p.endsWith("rad")) return (n * 180) / Math.PI;
    return n;
  };
  if (m[1].startsWith("rgb")) {
    const [r, g, b] = parts.map((p) => num(p, 255));
    if ([r, g, b].some(Number.isNaN)) return null;
    return rgbToHex({ r, g, b });
  }
  if (m[1].startsWith("hsl")) {
    const h = angle(parts[0]);
    const sv = parseFloat(parts[1]);
    const l = parseFloat(parts[2]);
    if (![h, sv, l].every(Number.isFinite)) return null;
    return hslToHex({ h, s: sv, l });
  }
  const l = num(parts[0], 1);
  const c = num(parts[1], 0.4);
  const h = parts[2] === "none" ? 0 : angle(parts[2]);
  if (![l, c, h].every(Number.isFinite)) return null;
  return oklchToHex({ l, c, h });
}
