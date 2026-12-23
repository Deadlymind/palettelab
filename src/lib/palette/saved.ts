// The visitor's library in this browser, and what can be done to it. Each step can be taken back, whatever
// has happened to the palette since: the library is no part of the work, so nobody hears of an edit here.
import { fromClassic } from "@/kit/classic";
import { CLASSIC_LIBRARY, classicLibrary } from "./classic";
import { addClassic, cleanName, cleanTags, mergeLibrary, readLibrary, type Saved, takeBack, type Unpacked } from "./library";
import { samePalette } from "./recent";
import { shelf } from "./shelf";

const EMPTY: Saved[] = [];
const shelved = shelf("palettelab:library:v1", readLibrary, EMPTY);

const freshId = (): string => crypto.randomUUID();

/** What changes when somebody renames a palette in the classic design. It knows no tags. */
const textOf = ({ id, name, colors }: Saved): string => [id, name, ...colors].join("\n");

/** Takes over what was saved or renamed in the classic design since the last time. There it stays as it is. */
function takeOver(): void {
  try {
    const { news, taken } = fromClassic("library", classicLibrary(), textOf);
    if (!news.length) return;
    const mine = shelved.get();
    const touched = new Set(fromClassic("library", mine, textOf).news.map(({ id }) => id));
    // What this browser refuses to store stays news.
    if (shelved.set(addClassic(mine, news, touched, freshId))) taken();
  } catch {
    // The library works without them, and the next visit tries again.
  }
}
let looked = false;
/** The first look at the library in this browser. Later ones only when another tab has the classic design open. */
function look(): void {
  if (looked || typeof window === "undefined") return;
  looked = true;
  takeOver();
  window.addEventListener("storage", ({ key }) => {
    if (key === CLASSIC_LIBRARY) takeOver();
  });
}

const get = (): Saved[] => {
  look();
  return shelved.get();
};

/** Writes the list. Gives back the way to undo it, and whether this browser keeps it. */
function put(next: Saved[]): { undo: () => void; kept: boolean } {
  const before = get();
  const kept = shelved.set(next);
  return { kept, undo: () => void shelved.set(takeBack(shelved.get(), before, next)) };
}

export const library = {
  get,
  use(): Saved[] {
    look();
    return shelved.use();
  },
  /** The entry with exactly these colours, if there is one. */
  find: (list: readonly Saved[], colors: readonly string[]): Saved | undefined => list.find((entry) => samePalette(entry.colors, colors)),
  add(colors: readonly string[], name: string, tags: string) {
    const entry: Saved = { id: freshId(), name: cleanName(name), tags: cleanTags(tags), colors: [...colors], createdAt: Date.now() };
    return { entry, ...put([entry, ...get()]) };
  },
  change: (id: string, name: string, tags: string[]) => put(get().map((entry) => (entry.id === id ? { ...entry, name: cleanName(name), tags } : entry))),
  remove: (id: string) => put(get().filter((entry) => entry.id !== id)),
  clear: () => put(EMPTY),
  /** Puts the palettes of a file beside the ones that are there. */
  take({ palettes }: Unpacked) {
    const { list, ...counts } = mergeLibrary(get(), palettes, freshId, Date.now());
    return { ...counts, ...put(list) };
  },
};
