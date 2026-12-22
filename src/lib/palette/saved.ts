// The visitor's library in this browser, and what can be done to it. Each step can be taken back, whatever
// has happened to the palette since: the library is no part of the work, so nobody hears of an edit here.
import { cleanName, cleanTags, mergeLibrary, readLibrary, type Saved, takeBack, type Unpacked } from "./library";
import { samePalette } from "./recent";
import { shelf } from "./shelf";

const EMPTY: Saved[] = [];
/** The key of the first version of the app: palettes saved then are still there. */
const shelved = shelf("palettelab:saved:v1", readLibrary, EMPTY);

const freshId = (): string => crypto.randomUUID();

/** Writes the list. Gives back the way to undo it, and whether this browser keeps it. */
function put(next: Saved[]): { undo: () => void; kept: boolean } {
  const before = shelved.get();
  const kept = shelved.set(next);
  return { kept, undo: () => void shelved.set(takeBack(shelved.get(), before, next)) };
}

export const library = {
  get: shelved.get,
  use: shelved.use,
  /** The entry with exactly these colours, if there is one. */
  find: (list: readonly Saved[], colors: readonly string[]): Saved | undefined => list.find((entry) => samePalette(entry.colors, colors)),
  add(colors: readonly string[], name: string, tags: string) {
    const entry: Saved = { id: freshId(), name: cleanName(name), tags: cleanTags(tags), colors: [...colors], createdAt: Date.now() };
    return { entry, ...put([entry, ...shelved.get()]) };
  },
  change: (id: string, name: string, tags: string) => put(shelved.get().map((entry) => (entry.id === id ? { ...entry, name: cleanName(name), tags: cleanTags(tags) } : entry))),
  remove: (id: string) => put(shelved.get().filter((entry) => entry.id !== id)),
  clear: () => put(EMPTY),
  /** Puts the palettes of a file beside the ones that are there. */
  take({ palettes }: Unpacked) {
    const { list, added, known } = mergeLibrary(shelved.get(), palettes, freshId, Date.now());
    return { added, known, ...put(list) };
  },
};
