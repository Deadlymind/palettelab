// What several parts of the workspace do in the same way, with the words that go with it.
import { plural, t } from "@/i18n";
import { copy, readableSize, toast } from "@/kit";
import { collectColors, pickDistinct } from "@/lib/color/collect";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { LARGEST_IMAGE, NotForUs, type Opened, openFile } from "@/lib/palette/files";
import { cleanName, nameOf, news, type Saved, type Unpacked } from "@/lib/palette/library";
import { library } from "@/lib/palette/saved";
import { palette } from "@/lib/palette/store";
import { forward, written } from "@/lib/words";
import { backToPicture, resetPoints, showPicture } from "./picture";
import { newTags, NO_SOURCE, type Source, source } from "./state";
import { openTool } from "./tool";

const undo = (action: () => void) => ({ label: t("Undo"), onClick: action });

/** Another palette in place of this one, with the way back. */
export function takeColours(colors: readonly string[], title: string, message: string): void {
  if (palette.replace(colors, title)) toast.success(message, { id: "palette", action: undo(palette.undo) });
  else toast(t("These are the colours you already have."), { id: "palette" });
}

export function removeColour(id: string, hex: string): void {
  if (palette.remove(id)) toast(t("Removed {hex}", { hex: written(hex) }), { id: "palette", action: undo(palette.undo) });
}

const NOT_KEPT = "This browser could not store your library, so what is new in it is gone when you close the page. Save it as a file to be safe.";
/** Says that something is in the library now, with the way back. */
function sayKept(name: string, { undo: back, kept }: { undo: () => void; kept: boolean }): void {
  if (kept) toast.success(t("Saved “{name}” to your library", { name }), { id: "library", action: undo(back) });
  else toast.error(t(NOT_KEPT), { id: "library" });
}

/** Another name or other tags for a palette in the library. */
export function changeSaved({ id, colors }: Saved, name: string, tags: string[]): void {
  sayKept(nameOf({ name: cleanName(name), colors }), library.change(id, name, tags));
}

/** Puts the palette on screen into the library, once. A palette that is there already takes a new name, and more tags. */
export function keepPalette(): void {
  const { colors, title } = palette.get();
  const known = library.find(library.get(), colors);
  const next = known && news(known, title, newTags.get());
  if (known && !next) {
    toast(t("This palette is already in your library as “{name}”.", { name: nameOf(known) }), { id: "library" });
    return;
  }
  const done = known && next ? library.change(known.id, next.name, next.tags) : library.add(colors, title, newTags.get());
  newTags.set("");
  sayKept(nameOf({ name: next ? next.name : cleanName(title), colors }), done);
}

export function takeLibrary(unpacked: Unpacked): void {
  const { added, known, tagged, undo: back, kept } = library.take(unpacked);
  const notes = [
    known ? plural(known, "{count} palette was already there", "{count} palettes were already there") : "",
    tagged ? plural(tagged, "{count} of them got new tags", "{count} of them got new tags") : "",
    unpacked.unread ? unreadWords(unpacked.unread) : "",
    unpacked.cut ? plural(unpacked.cut, "{count} palette was cut to ten colours", "{count} palettes were cut to ten colours") : "",
    unpacked.broken ? plural(unpacked.broken, "{count} entry held no palette and was left out", "{count} entries held no palette and were left out") : "",
    kept ? "" : t(NOT_KEPT),
  ].filter(Boolean);
  const description = notes.join(". ") || undefined;
  if (added) toast.success(plural(added, "Added {count} palette to your library", "Added {count} palettes to your library"), { id: "library", description, action: undo(back) });
  else if (tagged) toast.success(t("Only the tags in this file were new."), { id: "library", description, action: undo(back) });
  else toast(t("There is nothing new in this file."), { id: "library", description });
}

/** Collects the colours of a text, and chooses the most frequent ones that differ. */
function collected(text: string, title: string): Source {
  const { colors, ...rest } = collectColors(text);
  return { ...NO_SOURCE, ...rest, text, read: text, title, found: colors, chosen: new Set(pickDistinct(colors, MAX_COLORS)) };
}
/** Reads what somebody types. */
export const readText = (text: string): void => source.set(collected(text, ""));

/** Another text in place of the one before, which is a click away. */
function hold(next: Source, message: string): void {
  const before = source.get();
  source.set(next);
  if (before.text.trim() || before.found.length) toast(message, { id: "tool", action: undo(() => source.set(before)) });
}
export const clearText = (): void => hold(NO_SOURCE, t("Cleared the text"));

export const leftOutWords = (count: number): string => plural(count, "{count} place does not count: it is in a comment or fully transparent.", "{count} places do not count: they are in comments or fully transparent.");
export const estimatedWords = (count: number): string => plural(count, "{count} colour was mixed for print, so it is an estimate here.", "{count} colours were mixed for print, so they are estimates here.");
export const unreadWords = (count: number): string => plural(count, "{count} colour could not be read and was left out", "{count} colours could not be read and were left out");
export const CUT_SHORT = "The file ends too early, so there may have been more in it.";

/** A text that was pasted or opened. When there are no colours in it, the answer says what was looked for. */
export function bringText(text: string, title = ""): string | null {
  const next = collected(text, title);
  if (!next.found.length) return next.leftOut ? leftOutWords(next.leftOut) : t("PaletteLab looks for values such as #0F6E74, teal or rgb(15 110 116).");
  hold(next, t("This took the place of the text before."));
  return null;
}

/** Shows a picture in the drawer. The one before is a click away. */
export async function bringPicture(file: Blob, name: string): Promise<"shown" | "empty" | "late"> {
  const came = await showPicture(file, name, palette.get().colors.length);
  const back = came === "shown" && backToPicture();
  if (back) toast(t("This took the place of the picture before."), { id: "tool", action: undo(back) });
  return came;
}

export function findPoints(): void {
  const back = resetPoints();
  toast(t("The points are where they were found."), { id: "tool", action: back ? undo(back) : undefined });
}

/** Why a file could not be used: what happened, and what would help. */
type Refusal = { text: string; description?: string };

function takeSwatches({ title, all, colors, estimated, unread, cutShort }: Extract<Opened, { kind: "swatches" }>): Refusal | null {
  if (!colors.length) return { text: t("There are no colours in this file.") };
  const notes = [estimated ? estimatedWords(estimated) : "", cutShort ? t(CUT_SHORT) : "", unread ? unreadWords(unread) : ""];
  // A palette may hold a colour twice. Only when there are too many of them, each one counts once.
  const fits = [all, colors.map(({ hex }) => hex)].find((list) => list.length >= MIN_COLORS && list.length <= MAX_COLORS);
  if (fits) {
    const description = [fits.length < all.length ? t("Colours that came more than once are taken once.") : "", ...notes].filter(Boolean).join(" ") || undefined;
    if (palette.replace(fits, title)) toast.success(t("Opened “{name}”", { name: title }), { id: "palette", description, action: undo(palette.undo) });
    else toast(t("These are the colours you already have."), { id: "palette", description });
    return null;
  }
  // Too many for a palette: somebody has to choose.
  hold({ ...NO_SOURCE, title, found: colors, chosen: new Set(pickDistinct(colors, MAX_COLORS)), estimated, unread, cutShort }, t("This took the place of the text before."));
  openTool("text");
  return null;
}

/** How many files have come. A large one may still be read when the next one is there already. */
let files = 0;

/** Puts what is in a file where it belongs. */
async function bringFile(file: File): Promise<Refusal | null> {
  const turn = files;
  const opened = await openFile(file);
  if (opened.kind === "library") {
    takeLibrary(opened.library);
    openTool("library");
    return null;
  }
  if (opened.kind === "swatches") return takeSwatches(opened);
  if (opened.kind === "text") {
    const nothing = bringText(opened.text, file.name);
    if (nothing) return { text: t("There are no colours in this file."), description: nothing };
    openTool("text");
    return null;
  }
  if (file.size > LARGEST_IMAGE) return { text: t("That image is larger than 40 MB."), description: t("It has {size}. Make it smaller and try again.", { size: readableSize(file.size) }) };
  // Null when the browser cannot read it: a damaged file, or a kind such as HEIC.
  const came = await bringPicture(file, file.name).catch(() => null);
  if (came === "shown" && turn === files) openTool("image");
  if (came === "empty") return { text: t("This picture is transparent everywhere, so there is no colour to pick.") };
  return came ? null : { text: t("Could not read that image. Try a PNG, JPEG, WebP, GIF or SVG file.") };
}

/** Opens a picture, a swatch file, a library or anything with colours written in it. What is said about one file takes the place of what was said about the one before. */
export async function takeFile(file: File): Promise<void> {
  files += 1;
  const turn = files;
  toast.dismiss("file");
  // A large photo takes a moment on a phone.
  const wait = setTimeout(() => {
    if (turn === files) toast(t("Reading “{name}”", { name: file.name }), { id: "file", duration: Number.POSITIVE_INFINITY });
  }, 400);
  const refusal = await bringFile(file).catch(
    (error): Refusal =>
      error instanceof NotForUs
        ? { text: t("PaletteLab cannot open this kind of file."), description: t("It takes pictures, .ase and .gpl swatches, library files, and any text with colours in it.") }
        : { text: t("Could not read that file. It may be damaged.") },
  );
  clearTimeout(wait);
  if (turn !== files) return;
  toast.dismiss("file");
  if (refusal) toast.error(refusal.text, { id: "file", description: refusal.description });
}

export const copyColour = (value: string): void => void copy(value, t("Copied {hex}", { hex: forward(value) }));
