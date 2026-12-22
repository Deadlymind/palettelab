// What several parts of the workspace do in the same way, with the words that go with it.
import { plural, t } from "@/i18n";
import { copy, readableSize, toast } from "@/kit";
import { collectColors, type Found, pickDistinct } from "@/lib/color/collect";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { LARGEST_IMAGE, NotForUs, openFile } from "@/lib/palette/files";
import { nameOf, type Unpacked } from "@/lib/palette/library";
import { library } from "@/lib/palette/saved";
import { palette } from "@/lib/palette/store";
import { showPicture } from "./picture";
import { NO_SOURCE, source } from "./state";
import { openTool } from "./tool";

const undo = (action: () => void) => ({ label: t("Undo"), onClick: action });

/** Another palette in place of this one, with the way back. */
export function takeColours(colors: readonly string[], title: string, message: string): void {
  if (palette.replace(colors, title)) toast.success(message, { id: "palette", action: undo(palette.undo) });
  else toast(t("These are the colours you already have."), { id: "palette" });
}

export function removeColour(id: string, hex: string): void {
  if (palette.remove(id)) toast(t("Removed {hex}", { hex: hex.toUpperCase() }), { id: "palette", action: undo(palette.undo) });
}

const NOT_KEPT = "This browser keeps nothing, so the library is gone when you close the page. Export it as a file to be safe.";

/** Puts the palette on screen into the library, once. */
export function keepPalette(name = palette.get().title, tags = ""): boolean {
  const { colors } = palette.get();
  const known = library.find(library.get(), colors);
  if (known) {
    toast(t("This palette is already in your library as “{name}”.", { name: nameOf(known) }), { id: "library" });
    return false;
  }
  const { entry, undo: back, kept } = library.add(colors, name, tags);
  if (kept) toast.success(t("Saved “{name}” to your library", { name: nameOf(entry) }), { id: "library", action: undo(back) });
  else toast.error(t(NOT_KEPT), { id: "library" });
  return true;
}

export function takeLibrary(unpacked: Unpacked): void {
  const { added, known, undo: back, kept } = library.take(unpacked);
  const notes = [
    known ? plural(known, "{count} palette was already there", "{count} palettes were already there") : "",
    unpacked.cut ? plural(unpacked.cut, "{count} palette was cut to ten colours", "{count} palettes were cut to ten colours") : "",
    unpacked.broken ? plural(unpacked.broken, "{count} entry held no palette and was left out", "{count} entries held no palette and were left out") : "",
    kept ? "" : t(NOT_KEPT),
  ].filter(Boolean);
  const description = notes.join(". ") || undefined;
  if (added) toast.success(plural(added, "Added {count} palette to your library", "Added {count} palettes to your library"), { id: "library", description, action: undo(back) });
  else toast(t("There is nothing new in this file."), { id: "library", description });
}

/** Collects the colours of a text, and chooses the most frequent ones that differ. */
export function readText(text: string, title = ""): number {
  const { colors, seeThrough } = collectColors(text);
  source.set({ ...NO_SOURCE, text, read: text, title, found: colors, chosen: new Set(pickDistinct(colors, MAX_COLORS)), seeThrough });
  return colors.length;
}

function takeSwatches(title: string, colors: readonly Found[], estimated: number): void {
  if (!colors.length) {
    toast.error(t("There are no colours in this file."));
    return;
  }
  const rough = estimated ? plural(estimated, "{count} colour was mixed for print, so it is an estimate here.", "{count} colours were mixed for print, so they are estimates here.") : "";
  if (colors.length >= MIN_COLORS && colors.length <= MAX_COLORS) {
    if (palette.replace(colors.map(({ hex }) => hex), title)) toast.success(t("Opened “{name}”", { name: title }), { id: "palette", description: rough || undefined, action: undo(palette.undo) });
    else toast(t("These are the colours you already have."), { id: "palette" });
    return;
  }
  // Too many for a palette: somebody has to choose.
  source.set({ ...NO_SOURCE, title, found: colors, chosen: new Set(pickDistinct(colors, MAX_COLORS)), estimated });
  openTool("text");
}

/** Opens a picture, a swatch file, a library or anything with colours written in it. */
export async function takeFile(file: File): Promise<void> {
  try {
    const opened = await openFile(file);
    if (opened.kind === "image") {
      if (file.size > LARGEST_IMAGE) {
        toast.error(t("That image is larger than 40 MB."), { description: t("It has {size}. Make it smaller and try again.", { size: readableSize(file.size) }) });
        return;
      }
      if (await showPicture(file, file.name, palette.get().colors.length)) openTool("image");
      else toast.error(t("This picture is transparent everywhere, so there is no colour to pick."));
    } else if (opened.kind === "library") {
      takeLibrary(opened.library);
      openTool("library");
    } else if (opened.kind === "swatches") takeSwatches(opened.title, opened.colors, opened.estimated);
    else if (readText(opened.text, file.name)) openTool("text");
    else toast.error(t("There are no colours in this file."), { description: t("PaletteLab looks for values such as #0F6E74, teal or rgb(15 110 116).") });
  } catch (error) {
    if (error instanceof NotForUs) toast.error(t("PaletteLab cannot open this kind of file."), { description: t("It takes pictures, .ase and .gpl swatches, library files, and any text with colours in it.") });
    else toast.error(t("Could not read that file. It may be damaged."));
  }
}

export const copyColour = (written: string): void => void copy(written, t("Copied {hex}", { hex: written }));
