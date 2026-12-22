// The strip of the last palettes, to go back to. A new palette gets a new place in it; work on it
// changes it in place, so that a drag does not fill the strip.
import { normalizeHex } from "@/lib/color/convert";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";

export type Recent = { id: string; colors: string[]; at: number };
export const MOST_RECENT = 20;

export const samePalette = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((hex, i) => hex === b[i]);

/** Colours out of storage or a file: only valid ones, and only if a palette remains. */
export function cleanColors(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  const colors = input
    .map((entry) => (typeof entry === "string" ? normalizeHex(entry) : null))
    .filter((hex) => hex !== null)
    .slice(0, MAX_COLORS);
  return colors.length >= MIN_COLORS ? colors : null;
}

export function readRecent(raw: string | null): Recent[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((entry: Partial<Recent> | null): Recent[] => {
      const colors = cleanColors(entry?.colors);
      return colors && typeof entry?.id === "string" ? [{ id: entry.id, colors, at: typeof entry.at === "number" ? entry.at : 0 }] : [];
    });
  } catch {
    return [];
  }
}

type Change = {
  from: readonly string[];
  to: readonly string[];
  /** A whole new palette, or work on the one that is there. */
  how: "new" | "edit";
  /** The entry this tab is working on. Others are only looked at, and stay as they are. */
  own: string | null;
  at: number;
  id: () => string;
};

export function noteRecent(list: readonly Recent[], { from, to, how, own, at, id }: Change): { list: Recent[]; own: string | null } {
  const next = [...list];
  // The palette somebody comes from has a place too, also the very first one.
  if (!next.some((entry) => samePalette(entry.colors, from))) next.unshift({ id: id(), colors: [...from], at: at - 1 });
  if (next.some((entry) => samePalette(entry.colors, to))) return { list: next.slice(0, MOST_RECENT), own: null };
  const place = how === "edit" ? next.findIndex((entry) => entry.id === own && samePalette(entry.colors, from)) : -1;
  if (place >= 0) next[place] = { ...next[place], colors: [...to], at };
  else next.unshift({ id: id(), colors: [...to], at });
  return { list: next.slice(0, MOST_RECENT), own: place >= 0 ? own : next[0].id };
}
