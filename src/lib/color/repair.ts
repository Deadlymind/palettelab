import { contrastRatio } from "./contrast";
import { deltaE, hexToOklab, hexToOklch, hexToRgb, oklabToLinear, oklchToHex, oklchToOklab, rgbToHex } from "./convert";

export type Repair = {
  hex: string;
  /** The lowest contrast it has against the grounds it was made for. */
  ratio: number;
  /** How far it moved, as a distance in OKLab. */
  distance: number;
  way: "lighter" | "darker" | "none";
};

type Spot = { l: number; c: number; d: number };

const lowest = (hex: string, grounds: readonly string[]): number => Math.min(...grounds.map((ground) => contrastRatio(hex, ground)));

/** Relative luminance of an OKLCH colour, or null when a screen cannot show it. */
function luminance(l: number, c: number, h: number): number | null {
  const [r, g, b] = oklabToLinear(oklchToOklab({ l, c, h }));
  if (Math.min(r, g, b) < -1e-4 || Math.max(r, g, b) > 1.0001) return null;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How far the tint of a colour points away from this hue, in OKLab. One step of 1/255 is enough to turn a pale colour. */
function aside(hex: string, h: number): number {
  const { a, b } = hexToOklab(hex);
  const turn = (h * Math.PI) / 180;
  const along = a * Math.cos(turn) + b * Math.sin(turn);
  return Math.hypot(b * Math.cos(turn) - a * Math.sin(turn), Math.min(0, along));
}

/** White, black and the greys between them have no hue to keep, and must not get one. */
function repairGrey(hex: string, grounds: readonly string[], target: number): Repair | null {
  const own = hexToRgb(hex).r;
  let found: Repair | null = null;
  for (let value = 0; value < 256; value++) {
    const candidate = rgbToHex({ r: value, g: value, b: value });
    const ratio = lowest(candidate, grounds);
    if (ratio < target) continue;
    const distance = deltaE(hex, candidate);
    if (!found || distance < found.distance) found = { hex: candidate, ratio, distance, way: value > own ? "lighter" : "darker" };
  }
  return found;
}

/**
 * The colour closest to `hex` that has at least `target` contrast against every ground.
 * It keeps its hue: only lightness and chroma move, by the shortest way in OKLab. Null when no
 * colour of this hue can do it, not even at its very lightest or darkest.
 */
export function repair(hex: string, grounds: readonly string[], target: number): Repair | null {
  const now = lowest(hex, grounds);
  if (now >= target) return { hex, ratio: now, distance: 0, way: "none" };

  const { l, c, h } = hexToOklch(hex);
  if (c < 0.002) return repairGrey(hex, grounds, target);
  // The contrast formula, solved for the luminance that is just enough on either side.
  const levels = grounds.map((ground) => contrastRatio(ground, "#000000") * 0.05);
  const above = Math.max(...levels) * target - 0.05;
  const below = Math.min(...levels) / target - 0.05;

  const nearest = (way: "lighter" | "darker"): Repair | null => {
    const enough = way === "lighter" ? above : below;
    if (enough > 1 || enough < 0) return null;
    const passes = (y: number) => (way === "lighter" ? y >= enough : y <= enough);
    // A coarse grid over lightness and chroma, then five finer ones around the best point.
    const look = (start: Spot | null, centre: { l: number; c: number }, reachL: number, reachC: number, steps: number): Spot | null => {
      let best = start;
      for (let i = 0; i <= steps; i++) {
        const tryL = centre.l - reachL + (2 * reachL * i) / steps;
        if (tryL < 0 || tryL > 1) continue;
        for (let j = 0; j <= steps; j++) {
          const tryC = centre.c - reachC + (2 * reachC * j) / steps;
          if (tryC < 0) continue;
          const d = (tryL - l) ** 2 + (tryC - c) ** 2;
          if (best && d >= best.d) continue;
          const y = luminance(tryL, tryC, h);
          if (y !== null && passes(y)) best = { l: tryL, c: tryC, d };
        }
      }
      return best;
    };
    let best = look(null, { l: 0.5, c: c / 2 }, 0.5, c / 2, 60);
    if (!best) {
      // White and black belong to every hue, and the grid may just miss them.
      const end = way === "lighter" ? "#ffffff" : "#000000";
      return lowest(end, grounds) >= target ? { hex: end, ratio: lowest(end, grounds), distance: deltaE(hex, end), way } : null;
    }
    for (let round = 0, reach = 0.02; round < 5; round++, reach /= 5) best = look(best, best, reach, reach, 12) ?? best;
    // Files hold whole steps of 1/255. Of all colours around the exact one, the closest that passes is
    // taken, where straying from the hue counts as much as going further.
    const exact = hexToRgb(oklchToHex({ l: best.l, c: best.c, h }));
    let found: Repair | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let r = -2; r <= 2; r++)
      for (let g = -2; g <= 2; g++)
        for (let b = -2; b <= 2; b++) {
          const candidate = rgbToHex({ r: exact.r + r, g: exact.g + g, b: exact.b + b });
          const ratio = lowest(candidate, grounds);
          if (ratio < target) continue;
          const distance = deltaE(hex, candidate);
          const cost = distance < least ? distance + aside(candidate, h) : distance;
          if (cost >= least) continue;
          least = cost;
          found = { hex: candidate, ratio, distance, way };
        }
    return found;
  };

  const options = [nearest("lighter"), nearest("darker")].filter((option): option is Repair => option !== null);
  return options.sort((a, b) => a.distance - b.distance)[0] ?? null;
}

/** The highest contrast that a colour can reach on this ground, with black or white. Never below 4.58. */
export const bestPossible = (ground: string): number => Math.max(contrastRatio(ground, "#000000"), contrastRatio(ground, "#ffffff"));

export type PairFix = { change: "text" | "ground"; index: number; repair: Repair };

/**
 * Both ways to repair a pair: change the text, or change what lies behind it. The smaller change comes first.
 */
export function repairPair(colors: readonly string[], text: number, ground: number, target: number): PairFix[] {
  const fixes: PairFix[] = [];
  const asText = repair(colors[text], [colors[ground]], target);
  const asGround = repair(colors[ground], [colors[text]], target);
  if (asText) fixes.push({ change: "text", index: text, repair: asText });
  if (asGround) fixes.push({ change: "ground", index: ground, repair: asGround });
  return fixes.sort((a, b) => a.repair.distance - b.repair.distance);
}

/** What a repair costs: the colours that this one can be read with now, and no longer once it is `hex`. */
export const lostWith = (colors: readonly string[], index: number, hex: string, target: number): string[] =>
  colors.filter((other, at) => at !== index && contrastRatio(colors[index], other) >= target && contrastRatio(hex, other) < target);

/** How many of all pairs in a palette reach the target. */
export function passing(colors: readonly string[], target: number): { pass: number; all: number } {
  let pass = 0;
  let all = 0;
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      all += 1;
      if (contrastRatio(colors[i], colors[j]) >= target) pass += 1;
    }
  return { pass, all };
}

/** A look at one pair costs about a millisecond, and nearly always the first one is right. */
const MOST_LOOKS = 12;

/**
 * The failing pair that is most worth a repair, as [text, ground]: clearly too weak but within reach, and
 * after its repair more pairs of the palette pass than before, if there is such a pair. Null when all pass.
 */
export function weakPair(colors: readonly string[], target: number): [number, number] | null {
  const weak: { pair: [number, number]; off: number }[] = [];
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      const ratio = contrastRatio(colors[i], colors[j]);
      if (ratio < target) weak.push({ pair: [i, j], off: Math.abs(ratio - target * 0.6) });
    }
  if (!weak.length) return null;
  weak.sort((a, b) => a.off - b.off);
  const { pass } = passing(colors, target);
  const helps = ({ pair: [text, ground] }: (typeof weak)[number]): boolean => {
    const fix = repairPair(colors, text, ground, target)[0];
    return fix !== undefined && passing(colors.map((hex, at) => (at === fix.index ? fix.repair.hex : hex)), target).pass > pass;
  };
  return (weak.slice(0, MOST_LOOKS).find(helps) ?? weak[0]).pair;
}
