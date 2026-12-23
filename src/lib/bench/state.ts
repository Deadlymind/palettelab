// What the tools of the workspace remember while their drawers are closed.
import type { Found } from "@/lib/color/collect";
import type { Notation } from "@/lib/color/convert";
import type { VisionId } from "@/lib/color/cvd";
import type { FormatId } from "@/lib/color/export";
import type { Sample } from "@/lib/color/quantize";
import type { Leads } from "@/lib/color/roles";
import { cell } from "./cell";

/** Whose eyes the columns are shown to. */
export const eyes = cell<VisionId>("normal");

export const sheetSettings = cell<{ format: FormatId; notation: Notation; prefix: string }>({ format: "css", notation: "hex", prefix: "palette" });

/** Either the id of a swatch, so that it follows the palette, or a colour that is not in it. */
export type Ref = string;
export const pair = cell<{ text: Ref; ground: Ref; target: number } | null>(null);

export const scaleSettings = cell<{ base: Ref | null; name: string; format: FormatId; notation: Notation }>({ base: null, name: "brand", format: "css", notation: "hex" });

/** What stands in the library's field for tags, for the next palette that is saved. */
export const newTags = cell("");

/** Which of the palette's colours lead an interface, as places in it. */
export const leads = cell<{ [lead in keyof Leads]?: Ref }>({});

export type Picture = { url: string; name: string; width: number; height: number; pixels: ImageData };
export const picture = cell<Picture | null>(null);
/** The points on the picture, how many were asked for, and whether somebody has moved one. */
export type Points = { list: readonly Sample[]; asked: number; placed: boolean };
export const NO_POINTS: Points = { list: [], asked: 0, placed: false };
export const points = cell<Points>(NO_POINTS);

/** Colours from a text or a swatch file, and which of them are chosen. */
export type Source = { text: string; /** The text that `found` belongs to. It lags behind while somebody types. */ read: string; title: string; found: readonly Found[]; chosen: ReadonlySet<string>; seeThrough: number; toned: number; leftOut: number; estimated: number; unread: number; cutShort: boolean };
export const NO_SOURCE: Source = { text: "", read: "", title: "", found: [], chosen: new Set(), seeThrough: 0, toned: 0, leftOut: 0, estimated: 0, unread: 0, cutShort: false };
export const source = cell<Source>(NO_SOURCE);
