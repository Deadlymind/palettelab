import { hexToRgb, srgbToLinear } from "./convert";

/** WCAG 2.x relative luminance (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * srgbToLinear(r / 255) + 0.7152 * srgbToLinear(g / 255) + 0.0722 * srgbToLinear(b / 255);
}

/** WCAG 2.x contrast ratio, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export const WCAG = {
  aaNormal: 4.5,
  aaLarge: 3,
  aaaNormal: 7,
  aaaLarge: 4.5,
  ui: 3,
} as const;

export type WcagResult = {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  ui: boolean;
};

export function wcag(a: string, b: string): WcagResult {
  const ratio = contrastRatio(a, b);
  return {
    ratio,
    aaNormal: ratio >= WCAG.aaNormal,
    aaLarge: ratio >= WCAG.aaLarge,
    aaaNormal: ratio >= WCAG.aaaNormal,
    aaaLarge: ratio >= WCAG.aaaLarge,
    ui: ratio >= WCAG.ui,
  };
}

export type WcagLevel = "AAA" | "AA" | "AA Large" | "Fail";

/** Best level reached by a pair for body text; "AA Large" means large text only. */
export function wcagLevel(ratio: number): WcagLevel {
  if (ratio >= WCAG.aaaNormal) return "AAA";
  if (ratio >= WCAG.aaNormal) return "AA";
  if (ratio >= WCAG.aaLarge) return "AA Large";
  return "Fail";
}

const ratioFormats = new Map<string, Intl.NumberFormat>();

/** Truncate before formatting so a ratio of 4.499 stays below the 4.5 threshold. */
export function formatRatio(ratio: number, lang = "en"): string {
  let format = ratioFormats.get(lang);
  if (!format) {
    // Keep the same numerals as the WCAG thresholds, with the local decimal separator.
    format = new Intl.NumberFormat(lang, { numberingSystem: "latn", minimumFractionDigits: 2, maximumFractionDigits: 2 });
    ratioFormats.set(lang, format);
  }
  return format.format(Math.floor(ratio * 100) / 100);
}

/** Black or white, whichever reads better on the given background. */
export function readableOn(bg: string): "#000000" | "#ffffff" {
  return contrastRatio(bg, "#000000") >= contrastRatio(bg, "#ffffff") ? "#000000" : "#ffffff";
}
