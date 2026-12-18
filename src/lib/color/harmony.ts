import { clamp, hexToOklch, mod360, oklchToHex } from "./convert";

export type HarmonyId =
  | "random"
  | "analogous"
  | "complementary"
  | "split"
  | "triadic"
  | "tetradic"
  | "monochrome";

export const HARMONIES: { id: HarmonyId; label: string; hint: string }[] = [
  { id: "random", label: "Random", hint: "Free hues with balanced lightness" },
  { id: "analogous", label: "Analogous", hint: "Neighbouring hues" },
  { id: "complementary", label: "Complementary", hint: "Two opposite hues" },
  { id: "split", label: "Split-complementary", hint: "A hue and the two beside its opposite" },
  { id: "triadic", label: "Triadic", hint: "Three hues 120° apart" },
  { id: "tetradic", label: "Tetradic", hint: "Two complementary pairs" },
  { id: "monochrome", label: "Monochrome", hint: "One hue, many lightnesses" },
];

export const MIN_COLORS = 2;
export const MAX_COLORS = 10;

const ANCHORS: Partial<Record<HarmonyId, number[]>> = {
  complementary: [0, 180],
  split: [0, 150, 210],
  triadic: [0, 120, 240],
  tetradic: [0, 60, 180, 240],
  monochrome: [0],
};

type Rng = () => number;
const between = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

/** Hue offset (degrees from the base hue) for each slot of an `n` colour palette. */
function hueOffsets(mode: HarmonyId, n: number, rng: Rng): number[] {
  if (mode === "random") {
    // Golden-angle stepping keeps random hues from clumping together.
    const start = rng() * 360;
    return Array.from({ length: n }, (_, i) => start + i * 137.508 + between(rng, -24, 24));
  }
  if (mode === "analogous") {
    const range = Math.min(110, between(rng, 16, 26) * (n - 1));
    return Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -range / 2 + (range * i) / (n - 1)));
  }
  const anchors = ANCHORS[mode] ?? [0];
  const k = Math.min(anchors.length, n);
  // Slots that share an anchor sit next to each other so the palette reads as groups.
  return Array.from({ length: n }, (_, i) => {
    const anchor = anchors[Math.min(k - 1, Math.floor((i * k) / n))];
    const jitter = mode === "monochrome" ? between(rng, -3, 3) : between(rng, -7, 7);
    return anchor + jitter;
  });
}

export type Slot = { hex: string; locked: boolean };

/**
 * Generates a palette in OKLCH. Locked slots are returned unchanged, and the
 * first locked colour with a visible hue anchors the harmony so new colours
 * relate to what the user decided to keep.
 */
export function generatePalette(mode: HarmonyId, slots: Slot[], rng: Rng = Math.random): string[] {
  const n = slots.length;
  const offsets = hueOffsets(mode, n, rng);

  let baseHue = rng() * 360;
  const anchorIndex = slots.findIndex((s) => s.locked && hexToOklch(s.hex).c > 0.03);
  if (anchorIndex >= 0 && mode !== "random") {
    baseHue = hexToOklch(slots[anchorIndex].hex).h - offsets[anchorIndex];
  }

  const mono = mode === "monochrome";
  const lMin = between(rng, mono ? 0.2 : 0.28, mono ? 0.32 : 0.44);
  const lMax = between(rng, 0.86, mono ? 0.96 : 0.94);
  const descending = rng() < 0.5;
  const baseChroma = between(rng, mono ? 0.05 : 0.1, mono ? 0.17 : 0.21);
  // Now and then keep the lightest and darkest colours close to neutral: handy for backgrounds and text.
  const neutralEnds = !mono && mode !== "random" && rng() < 0.35;

  return slots.map((slot, i) => {
    if (slot.locked) return slot.hex;
    let l: number;
    if (mode === "random") {
      l = between(rng, 0.3, 0.93);
    } else {
      const t = n === 1 ? 0.5 : i / (n - 1);
      l = lMin + (lMax - lMin) * (descending ? 1 - t : t) + (mono ? 0 : between(rng, -0.04, 0.04));
    }
    l = clamp(l, 0.14, 0.975);
    // Chroma tapers towards white and black, where little of it fits in sRGB anyway.
    const taper = 1 - Math.pow(Math.abs(2 * l - 1), 2.6);
    let c = baseChroma * between(rng, 0.72, 1.22) * (0.35 + 0.65 * taper);
    if (neutralEnds && (i === 0 || i === n - 1)) c *= 0.22;
    return oklchToHex({ l, c, h: mod360(baseHue + offsets[i]) });
  });
}

/** Deterministic PRNG (mulberry32) for reproducible palettes in tests and static markup. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
