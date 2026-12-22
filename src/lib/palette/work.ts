// What can be done to a palette, as plain functions: each gives back a new one.
import { deltaE, mix } from "@/lib/color/convert";
import { generatePalette, type HarmonyId, MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";

/** The id stays with the place, so a lock or a drag follows it when the colour changes. */
export type Swatch = { id: string; hex: string };
/** `title` is empty until somebody gives the palette a name. */
export type Work = { swatches: readonly Swatch[]; title: string };

let count = 0;
export const newId = (): string => `s${++count}`;
export const workOf = (colors: readonly string[], title = ""): Work => ({ swatches: colors.slice(0, MAX_COLORS).map((hex) => ({ id: newId(), hex })), title });
export const colorsOf = (work: Work): string[] => work.swatches.map(({ hex }) => hex);

type Rng = () => number;

export function regenerate(work: Work, locks: ReadonlySet<string>, mode: HarmonyId, rng: Rng = Math.random): Work {
  const colors = generatePalette(
    mode,
    work.swatches.map(({ id, hex }) => ({ hex, locked: locks.has(id) && false })),
    rng,
  );
  // With nothing kept it is another palette, and the name it had no longer fits.
  const kept = work.swatches.some(({ id }) => locks.has(id));
  return { swatches: work.swatches.map(({ id }, i) => ({ id, hex: colors[i] })), title: kept ? work.title : "" };
}

export const recolor = (work: Work, id: string, hex: string): Work =>
  work.swatches.some((swatch) => swatch.id === id && swatch.hex !== hex) ? { ...work, swatches: work.swatches.map((swatch) => (swatch.id === id ? { id, hex } : swatch)) } : work;

export function move(work: Work, from: number, to: number): Work {
  const { length } = work.swatches;
  if (from === to || from < 0 || to < 0 || from >= length || to >= length) return work;
  const swatches = [...work.swatches];
  swatches.splice(to, 0, ...swatches.splice(from, 1));
  return { ...work, swatches };
}

/**
 * A new colour at this place: between two others their blend, otherwise one that belongs to the
 * harmony. A blend that looks like a colour that is already there would be of no use.
 */
export function insert(work: Work, at: number, mode: HarmonyId, rng: Rng = Math.random): Work {
  const { swatches } = work;
  if (swatches.length >= MAX_COLORS) return work;
  const place = Math.min(Math.max(0, at), swatches.length);
  const [before, after] = [swatches[place - 1], swatches[place]];
  let hex = before && after ? mix(before.hex, after.hex) : null;
  if (hex === null || swatches.some((swatch) => deltaE(swatch.hex, hex as string) < 0.05)) {
    const slots = swatches.map((swatch) => ({ hex: swatch.hex, locked: true }));
    slots.splice(place, 0, { hex: "#000000", locked: false });
    hex = generatePalette(mode, slots, rng)[place];
  }
  return { ...work, swatches: [...swatches.slice(0, place), { id: newId(), hex }, ...swatches.slice(place)] };
}

export const remove = (work: Work, id: string): Work => (work.swatches.length > MIN_COLORS ? { ...work, swatches: work.swatches.filter((swatch) => swatch.id !== id) } : work);
