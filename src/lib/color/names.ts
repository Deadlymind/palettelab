import { t } from "@/i18n";
import { hexToOklch } from "./convert";

const HUES: [maxHue: number, name: string][] = [
  [12, "Rose"],
  [35, "Red"],
  [58, "Orange"],
  [92, "Amber"],
  [112, "Yellow"],
  [132, "Lime"],
  [158, "Green"],
  [178, "Emerald"],
  [200, "Teal"],
  [225, "Cyan"],
  [250, "Sky"],
  [272, "Blue"],
  [292, "Indigo"],
  [312, "Violet"],
  [335, "Magenta"],
  [352, "Pink"],
  [360, "Rose"],
];

/** A short descriptive name such as "Deep Teal" or "Pale Amber", derived from OKLCH. */
export function colorName(hex: string): string {
  // Translate the complete phrase so adjectives agree with each colour and can change position.
  return t(englishColorName(hex));
}

export function englishColorName(hex: string): string {
  const { l, c, h } = hexToOklch(hex);
  if (c < 0.018) {
    if (l > 0.985) return "White";
    if (l > 0.9) return "Off White";
    if (l > 0.75) return "Light Grey";
    if (l > 0.5) return "Grey";
    if (l > 0.3) return "Charcoal";
    if (l > 0.12) return "Off Black";
    return "Black";
  }
  let hue = HUES.find(([max]) => h <= max)?.[1] ?? "Rose";
  // The same hue is teal when it is dark and cyan when it is light: #008080 and #00ffff share it.
  if (h > 178 && h <= 215) hue = l < 0.72 ? "Teal" : "Cyan";
  // Dark, low-chroma warm colours read as browns and olives rather than oranges and yellows.
  if (l < 0.58 && c < 0.13) {
    if (hue === "Orange" || hue === "Amber" || (hue === "Red" && c < 0.09)) hue = "Brown";
    else if (hue === "Yellow" || hue === "Lime") hue = "Olive";
  } else if (l > 0.8 && c < 0.07 && (hue === "Orange" || hue === "Amber" || hue === "Yellow")) {
    return l > 0.92 ? "Cream" : "Sand";
  }
  let mod = "";
  if (l > 0.9) mod = c > 0.12 ? "Vivid" : "Pale";
  else if (l < 0.34) mod = "Deep";
  else if (c < 0.055) mod = l > 0.7 ? "Misty" : "Dusty";
  else if (l > 0.8) mod = "Light";
  // Pure blue is dark by the numbers, and nobody would call it that.
  else if (c > 0.19 && l > 0.44) mod = "Vivid";
  else if (l < 0.55) mod = "Dark";
  else if (c < 0.1) mod = "Soft";
  return mod ? `${mod} ${hue}` : hue;
}

export function slugify(input: string, fallback = "color"): string {
  const s = input
    .normalize("NFKD")
    .toLowerCase()
    // Drop the accents themselves, so "Crème" is creme and not cre-me.
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!s) return fallback;
  return /^[0-9]/.test(s) ? `${fallback}-${s}` : s;
}
