import type { Swatch } from "@/lib/palette/work";
import type { Ref } from "./state";

/** Whether this place is still in the palette. A colour of its own always is. */
export const isThere = (ref: Ref, swatches: readonly Swatch[]): boolean => ref.startsWith("#") || swatches.some(({ id }) => id === ref);

/** The colour a tool is looking at: a place in the palette, whose colour may change, or a colour of its own. */
export function resolve(ref: Ref | null | undefined, swatches: readonly Swatch[], otherwise: string): string {
  if (!ref) return otherwise;
  return ref.startsWith("#") ? ref : (swatches.find(({ id }) => id === ref)?.hex ?? otherwise);
}
