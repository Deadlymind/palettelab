import { hexToOklch, oklchToHex } from "./convert";

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** Target OKLCH lightness for each step of a typical 50–950 scale. */
const L_TARGETS = [0.977, 0.946, 0.89, 0.818, 0.726, 0.636, 0.548, 0.464, 0.386, 0.314, 0.232];
/** Relative chroma per step: strongest around 500, fading towards both ends. */
const C_FACTORS = [0.1, 0.22, 0.46, 0.74, 0.94, 1, 0.97, 0.87, 0.74, 0.6, 0.44];

export type ScaleStep = { step: number; hex: string; isBase: boolean };

/**
 * Builds a 50–950 tint and shade scale around a base colour. The base keeps its
 * exact value on the step whose lightness is closest, and the remaining steps
 * are spread in OKLCH between it and near-white / near-black with the same hue.
 */
export function generateScale(baseHex: string): ScaleStep[] {
  const base = hexToOklch(baseHex);
  let anchor = 0;
  for (let i = 1; i < L_TARGETS.length; i++) {
    if (Math.abs(L_TARGETS[i] - base.l) < Math.abs(L_TARGETS[anchor] - base.l)) anchor = i;
  }
  const last = L_TARGETS.length - 1;
  const lTop = Math.max(L_TARGETS[0], base.l);
  const lBottom = Math.min(L_TARGETS[last], base.l);

  return SCALE_STEPS.map((step, i) => {
    if (i === anchor) return { step, hex: baseHex, isBase: true };
    let l: number;
    if (i < anchor) {
      const t = (L_TARGETS[i] - L_TARGETS[anchor]) / (L_TARGETS[0] - L_TARGETS[anchor]);
      l = base.l + (lTop - base.l) * t;
    } else {
      const t = (L_TARGETS[anchor] - L_TARGETS[i]) / (L_TARGETS[anchor] - L_TARGETS[last]);
      l = base.l - (base.l - lBottom) * t;
    }
    const c = Math.min(0.32, (base.c * C_FACTORS[i]) / C_FACTORS[anchor]);
    return { step, hex: oklchToHex({ l, c, h: base.h }), isBase: false };
  });
}
