// The library: palettes with names and tags, and one file that holds them all.
import { t } from "@/i18n";
import { englishColorName, colorName } from "@/lib/color/names";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { parseColor } from "@/lib/color/parse";
import { cleanColors, samePalette } from "./recent";

export type Saved = { id: string; name: string; tags: string[]; colors: string[]; createdAt: number };

export const LONGEST_NAME = 80;
const LONGEST_TAG = 30;
const MOST_TAGS = 12;

const oneLine = (text: unknown, most: number): string => (typeof text === "string" ? [...text.replace(/\s+/g, " ").trim()].slice(0, most).join("") : "");
export const cleanName = (name: unknown): string => oneLine(name, LONGEST_NAME);

/** Tags as typed, with commas between them: "Client, spring 26". Each of them once, whatever its capitals. */
export function cleanTags(input: unknown): string[] {
  const list = typeof input === "string" ? input.split(/[,;\n，、،]/) : Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const entry of list) {
    const tag = oneLine(entry, LONGEST_TAG).replace(/^#+(?=\S)/, "");
    const key = tag.toLowerCase();
    if (!tag || seen.has(key) || tags.length >= MOST_TAGS) continue;
    seen.add(key);
    tags.push(tag);
  }
  return tags;
}

/** What is stored in this browser. Entries from before there were tags have none. */
export function readLibrary(raw: string | null): Saved[] {
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((entry: Partial<Saved> | null): Saved[] => {
      const colors = cleanColors(entry?.colors);
      if (!colors || typeof entry?.id !== "string") return [];
      return [{ id: entry.id, name: cleanName(entry.name), tags: cleanTags(entry.tags), colors, createdAt: typeof entry.createdAt === "number" ? entry.createdAt : 0 }];
    });
  } catch {
    return [];
  }
}

/** A name for a palette nobody has named yet: "Deep Teal to Rose". */
export const suggestName = (colors: readonly string[]): string => t("{first} to {last}", { first: colorName(colors[0]), last: colorName(colors[colors.length - 1]) });
export const nameOf = (palette: { name: string; colors: readonly string[] }): string => palette.name || suggestName(palette.colors);

/** What a name and tags mean for an entry that is there already. Null when they say nothing new. */
export function news(entry: Saved, name: string, tags: string): Pick<Saved, "name" | "tags"> | null {
  const next = { name: cleanName(name) || entry.name, tags: cleanTags([...entry.tags, ...cleanTags(tags)]) };
  return next.name === entry.name && next.tags.length === entry.tags.length ? null : next;
}

/** All tags with how many palettes carry them, the most frequent first. */
export function tagsOf(list: readonly Saved[]): { tag: string; count: number }[] {
  const all = new Map<string, { tag: string; count: number }>();
  for (const { tags } of list)
    for (const tag of tags) {
      const known = all.get(tag.toLowerCase());
      if (known) known.count += 1;
      else all.set(tag.toLowerCase(), { tag, count: 1 });
    }
  return [...all.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

const plain = (text: string): string => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every word has to be found: in the name, a tag, a hex value or the name of a colour. */
export function searchLibrary(list: readonly Saved[], query: string, tag: string | null = null): Saved[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return list.filter((palette) => {
    if (tag !== null && !palette.tags.some((own) => own.toLowerCase() === tag.toLowerCase())) return false;
    if (!words.length) return true;
    const text = plain([nameOf(palette), ...palette.tags, ...palette.colors, ...palette.colors.map(colorName), ...palette.colors.map(englishColorName)].join(" "));
    return words.every((word) => text.includes(word));
  });
}

/* The file */
export function packLibrary(list: readonly Saved[]): string {
  const palettes = list.map((palette) => ({ name: nameOf(palette), tags: palette.tags, colors: palette.colors, saved: palette.createdAt ? new Date(palette.createdAt).toISOString() : undefined }));
  return `${JSON.stringify({ app: "palettelab", version: 1, palettes }, null, 2)}\n`;
}

export type Unpacked = { palettes: Omit<Saved, "id">[]; /** Entries that hold no palette. */ broken: number; /** Palettes that were cut at ten colours. */ cut: number; /** Colours that mean nothing, in palettes that were taken without them. */ unread: number };

/** Reads a library file, also one that was written by hand. Throws when it is no such file. */
export function unpackLibrary(text: string): Unpacked {
  const data = JSON.parse(text.replace(/^\uFEFF/, "")) as { palettes?: unknown } | unknown[];
  const list = Array.isArray(data) ? data : data?.palettes;
  if (!Array.isArray(list)) throw new Error("Not a library");
  const result: Unpacked = { palettes: [], broken: 0, cut: 0, unread: 0 };
  for (const entry of list as Record<string, unknown>[]) {
    const written: unknown[] = Array.isArray(entry?.colors) ? entry.colors : [];
    const colors = written.map((color) => (typeof color === "string" ? parseColor(color) : null)).filter((hex) => hex !== null);
    if (colors.length < MIN_COLORS) {
      result.broken += 1;
      continue;
    }
    result.unread += written.length - colors.length;
    if (colors.length > MAX_COLORS) result.cut += 1;
    const saved = Date.parse(String(entry.saved ?? ""));
    result.palettes.push({ name: cleanName(entry.name), tags: cleanTags(entry.tags), colors: colors.slice(0, MAX_COLORS), createdAt: Number.isNaN(saved) ? 0 : saved });
  }
  return result;
}

/** Takes one change back, from `after` to `before`, and leaves alone what has happened since, here or in another tab. */
export function takeBack(now: readonly Saved[], before: readonly Saved[], after: readonly Saved[]): Saved[] {
  const was = new Map(before.map((entry) => [entry.id, entry]));
  const became = new Map(after.map((entry) => [entry.id, entry]));
  // What the change added goes. What it altered is as it was.
  const list = now.flatMap((entry) => {
    const old = was.get(entry.id);
    if (!old) return became.has(entry.id) ? [] : [entry];
    return became.get(entry.id) === old ? [entry] : [old];
  });
  // What it removed stands behind its old neighbour again.
  before.forEach((entry, at) => {
    if (became.has(entry.id) || list.some(({ id }) => id === entry.id)) return;
    const neighbour = before.slice(0, at).findLast(({ id }) => list.some((other) => other.id === id));
    list.splice(neighbour ? list.findIndex(({ id }) => id === neighbour.id) + 1 : 0, 0, entry);
  });
  return list;
}

/**
 * Puts in what was saved or renamed in the classic design. An entry that was taken over before gets its new
 * name and keeps its tags. When it was renamed here as well, both stand side by side.
 */
export function addClassic(mine: readonly Saved[], fromThere: readonly Saved[], changedHere: ReadonlySet<string>, id: () => string): Saved[] {
  const list = [...mine];
  const fresh: Saved[] = [];
  for (const entry of fromThere) {
    const at = list.findIndex((own) => own.id === entry.id);
    if (at >= 0 && !changedHere.has(entry.id)) list[at] = { ...entry, tags: list[at].tags };
    else if (!list.some((own) => nameOf(own) === nameOf(entry) && samePalette(own.colors, entry.colors))) fresh.push(at >= 0 ? { ...entry, id: id() } : entry);
  }
  return [...fresh, ...list];
}

/** Adds palettes from a file. One with the same name and colours stays as it is, and only gains the tags. */
export function mergeLibrary(mine: readonly Saved[], incoming: readonly Omit<Saved, "id">[], id: () => string, now: number): { list: Saved[]; added: number; known: number; tagged: number } {
  const list = [...mine];
  const fresh: Saved[] = [];
  let known = 0;
  for (const palette of incoming) {
    const twin = (one: Saved) => nameOf(one) === nameOf(palette) && samePalette(one.colors, palette.colors);
    const at = list.findIndex(twin);
    if (at >= 0) {
      known += 1;
      list[at] = { ...list[at], tags: cleanTags([...list[at].tags, ...palette.tags]) };
    } else if (fresh.some(twin)) known += 1;
    else fresh.push({ ...palette, id: id(), createdAt: palette.createdAt || now });
  }
  const tagged = list.filter((entry, at) => entry.tags.length > mine[at].tags.length).length;
  return { list: [...fresh, ...list], added: fresh.length, known, tagged };
}
