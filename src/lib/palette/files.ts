// What a file has to offer: a picture to pick from, a list of colours, or a whole library.
import { collectColors, type Found } from "@/lib/color/collect";
import { readAse, readGpl, type SwatchFile } from "@/lib/color/swatches";
import { type Unpacked, unpackLibrary } from "./library";

export type Opened =
  | { kind: "image"; file: File }
  | { kind: "library"; library: Unpacked }
  /** `all` holds every swatch in its order, `colors` each colour once. `estimated` counts those that were mixed for print and are only roughly right on a screen, `unread` those that hold no colour. */
  | { kind: "swatches"; title: string; all: string[]; colors: Found[]; estimated: number; unread: number; cutShort: boolean }
  | { kind: "text"; text: string };

/** Everything the generator opens, for file fields. */
export const ACCEPTED = "image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.bmp,.svg,.ase,.gpl,.json,.css,.scss,.sass,.less,.txt,.html,.xml,text/*,application/json";
export const LARGEST_IMAGE = 40 * 1024 * 1024;
const LARGEST_TEXT = 8 * 1024 * 1024;

const swatches = ({ title, swatches: list, unread }: SwatchFile, name: string, { estimated = 0, cutShort = false } = {}): Opened => {
  const seen = new Map<string, Found>();
  for (const { name: from, hex } of list) {
    const known = seen.get(hex);
    if (known) known.count += 1;
    else seen.set(hex, { hex, count: 1, from });
  }
  return { kind: "swatches", title: title || name, all: list.map(({ hex }) => hex), colors: [...seen.values()], estimated, unread, cutShort };
};

export class NotForUs extends Error {}

/** Looks into the file: what it is called says less than how it begins. */
export async function openFile(file: File): Promise<Opened> {
  const name = file.name.replace(/\.(tokens\.json|tailwind\.css|\w+)$/i, "");
  const start = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (String.fromCharCode(...start.subarray(0, 4)) === "ASEF") {
    const found = readAse(new Uint8Array(await file.arrayBuffer()));
    return swatches(found, name, found);
  }
  const vector = /svg/.test(file.type) || /\.svg$/i.test(file.name);
  if (!vector && (file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.name))) return { kind: "image", file };
  if (start.includes(0) || file.size > LARGEST_TEXT) throw new NotForUs(file.name);

  const text = await file.text();
  if (/^\uFEFF?GIMP Palette/.test(text)) return swatches(readGpl(text), name);
  if (/^\s*[[{]/.test(text)) {
    try {
      const library = unpackLibrary(text);
      if (library.palettes.length) return { kind: "library", library };
    } catch {
      // Some other JSON: tokens, a theme, a list. Its colours are collected like those of any text.
    }
  }
  // A drawing says its colours in words. One that holds a photograph has to be looked at instead.
  if (vector && collectColors(text).colors.length < 2) return { kind: "image", file };
  return { kind: "text", text };
}
