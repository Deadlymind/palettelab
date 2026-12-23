// What the classic design of PaletteLab keeps in this browser. Both designs live at one address and share its
// storage. What the classic one has kept belongs to it: it is read here, taken over where it is news, and only
// deleted by the buttons on the privacy page, which say so.
import { useSyncExternalStore } from "react";
import { type Saved, readLibrary } from "./library";
import { CLASSIC_PALETTE, opening } from "./paint";

/** The palettes that were saved there. */
export const CLASSIC_LIBRARY = "palettelab:saved:v1";
type Place = typeof CLASSIC_PALETTE | typeof CLASSIC_LIBRARY;

function read(place: Place): string | null {
  try {
    return window.localStorage.getItem(place);
  } catch {
    return null;
  }
}

/** The palette that is open in the classic design, or null when nobody has done anything there. */
export const classicPalette = (): string[] | null => opening("", null, null, read(CLASSIC_PALETTE));

/** The palettes that were saved in the classic design, in the shape of this library. */
export const classicLibrary = (): Saved[] => readLibrary(read(CLASSIC_LIBRARY));

const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};

/** Deletes one of them. Gives back the way to undo it, letter by letter. */
export function forgetClassic(place: Place): () => void {
  const before = read(place);
  try {
    window.localStorage.removeItem(place);
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
  tell();
  return () => {
    try {
      if (before !== null) window.localStorage.setItem(place, before);
    } catch {
      // It was there a moment ago, so there is room for it.
    }
    tell();
  };
}

/** Whether the classic design has a palette open, and how many it has saved. As text, because React compares it. */
const summary = (): string => `${classicPalette() ? 1 : 0} ${classicLibrary().length}`;
const listen = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};
export function useClassicSaves(): { open: boolean; saved: number } {
  const [open, saved] = useSyncExternalStore(listen, summary, () => "0 0").split(" ").map(Number);
  return { open: open > 0, saved };
}
