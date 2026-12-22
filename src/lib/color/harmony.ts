import { clamp, deltaE, hexToOklch, mod360, type OKLCH, oklchToHex } from "./convert";
import { maxChroma } from "./parse";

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
    // Golden-angle steps keep random hues from clumping together.
    return Array.from({ length: n }, (_, i) => i * 137.508 + between(rng, -24, 24));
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

/** A whole palette is rolled again while two of its colours are this close in OKLab, up to `TRIES` times. */
const TOO_CLOSE = 0.09;
const TRIES = 10;

const shuffled = <T>(list: readonly T[], rng: Rng): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** The distance between the two most similar colours. Pairs of locked colours don't count: they are wanted. */
function closest(colors: readonly string[], slots: readonly Slot[]): number {
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) if (!(slots[i].locked && slots[j].locked)) least = Math.min(least, deltaE(colors[i], colors[j]));
  return least;
}

/**
 * Lightness for every slot: steps from dark to light at even distances, so a palette always holds
 * something for text and something for backgrounds. Locked colours take the steps they are closest to.
 */
function lightnesses(slots: readonly Slot[], from: number, to: number, ramp: boolean, rng: Rng): number[] {
  const n = slots.length;
  const step = (to - from) / Math.max(1, n - 1);
  const levels = Array.from({ length: n }, (_, i) => from + step * i + (i > 0 && i < n - 1 ? between(rng, -0.22, 0.22) * step : 0));
  const locked = slots.map((slot) => (slot.locked ? hexToOklch(slot.hex).l : null));
  for (const l of locked) if (l !== null) levels.splice(levels.reduce((near, level, i) => (Math.abs(level - l) < Math.abs(levels[near] - l) ? i : near), 0), 1);

  const place = (order: readonly number[]) => {
    const left = [...order];
    return locked.map((l) => l ?? (left.shift() as number));
  };
  if (ramp) return place(rng() < 0.5 ? levels : [...levels].reverse());
  // Neighbours of different lightness keep the columns apart: the best of a few random orders.
  let best = place(levels);
  let most = -1;
  for (let i = 0; i < 12; i++) {
    const row = place(shuffled(levels, rng));
    const least = Math.min(...row.slice(1).map((l, at) => Math.abs(l - row[at])));
    if (least > most) [best, most] = [row, least];
  }
  return best;
}

function roll(mode: HarmonyId, slots: readonly Slot[], rng: Rng): string[] {
  const n = slots.length;
  const offsets = hueOffsets(mode, n, rng);
  const kept = slots.map((slot) => (slot.locked ? hexToOklch(slot.hex) : null));
  const anchor = kept.findIndex((color) => color !== null && color.c > 0.03);
  const base = anchor >= 0 ? (kept[anchor] as OKLCH).h - offsets[anchor] : rng() * 360;

  const mono = mode === "monochrome";
  const from = between(rng, mono ? 0.18 : 0.24, mono ? 0.3 : 0.36);
  const to = between(rng, 0.9, 0.965);
  const levels = lightnesses(slots, from, to, rng() < (mono ? 0.6 : 0.25), rng);

  // How much of the colour that a screen can show: soft, rich or full. Locked colours pull towards their own.
  let strength = between(rng, mono ? 0.4 : 0.5, 0.98);
  if (anchor >= 0) strength = (strength + clamp((kept[anchor] as OKLCH).c / Math.max(0.01, maxChroma((kept[anchor] as OKLCH).l, (kept[anchor] as OKLCH).h)), 0.2, 1)) / 2;
  // Now and then the lightest and the darkest colour are nearly neutral: good for paper and text.
  const quietEnds = !mono && rng() < 0.4;

  return slots.map((slot, i) => {
    if (slot.locked) return slot.hex;
    const h = mod360(base + offsets[i]);
    const l = levels[i];
    const end = l > 0.86 || l < 0.32;
    const part = strength * between(rng, 0.86, 1.06) * (end ? (quietEnds ? 0.25 : 0.75) : 1);
    return oklchToHex({ l, c: Math.min(0.235, clamp(part, 0, 1) * maxChroma(l, h)), h });
  });
}

/**
 * Generates a palette in OKLCH. Locked slots are returned unchanged, and the first locked colour
 * with a visible hue anchors the harmony, so new colours relate to what somebody decided to keep.
 */
export function generatePalette(mode: HarmonyId, slots: readonly Slot[], rng: Rng = Math.random): string[] {
  let best: string[] = [];
  let widest = -1;
  // Ten shades of one hue sit closer together than five free colours.
  const enough = Math.min(TOO_CLOSE, 0.42 / slots.length);
  for (let i = 0; i < TRIES; i++) {
    const colors = roll(mode, slots, rng);
    const apart = closest(colors, slots);
    if (apart > widest) [best, widest] = [colors, apart];
    if (apart >= enough) break;
  }
  return best;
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
