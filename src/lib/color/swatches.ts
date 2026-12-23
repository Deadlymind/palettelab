// Swatch files of design programs: Adobe's .ase and the palettes of GIMP, Inkscape and Krita (.gpl).
import { clamp, hexToRgb, rgbToHex } from "./convert";
import { fit, labToLinear } from "./parse";

export type Swatch = { name: string; hex: string };
export type SwatchFile = { title: string; swatches: Swatch[]; /** Swatches that hold no colour anybody can read. */ unread: number };

const GROUP = 0xc001;
const GROUP_END = 0xc002;
const COLOR = 0x0001;

/** Names inside these files are one line without control characters, cut between two signs and never inside an emoji. */
const oneLine = (text: string): string => [...text.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim()].slice(0, 120).join("");

/** Adobe Swatch Exchange: one group with the palette, every colour as global RGB. */
export function toAse(title: string, swatches: readonly Swatch[]): Uint8Array<ArrayBuffer> {
  const words = (text: string) => {
    // Two bytes per letter and a zero at the end. The length counts letters, with that zero.
    const out = new Uint8Array(2 + (text.length + 1) * 2);
    const view = new DataView(out.buffer);
    view.setUint16(0, text.length + 1);
    for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i));
    return out;
  };
  const block = (type: number, ...parts: Uint8Array[]) => {
    const size = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(6 + size);
    const view = new DataView(out.buffer);
    view.setUint16(0, type);
    view.setUint32(2, size);
    let at = 6;
    for (const part of parts) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  };
  const color = ({ name, hex }: Swatch) => {
    const values = new Uint8Array(18);
    const view = new DataView(values.buffer);
    values.set([0x52, 0x47, 0x42, 0x20]); // "RGB "
    const { r, g, b } = hexToRgb(hex);
    [r, g, b].forEach((value, i) => view.setFloat32(4 + i * 4, value / 255));
    view.setUint16(16, 0);
    return block(COLOR, words(oneLine(name)), values);
  };
  const blocks = [block(GROUP, words(oneLine(title))), ...swatches.map(color), block(GROUP_END)];
  const head = new Uint8Array(12);
  head.set([0x41, 0x53, 0x45, 0x46, 0, 1, 0, 0]); // "ASEF", version 1.0
  new DataView(head.buffer).setUint32(8, blocks.length);
  const out = new Uint8Array(blocks.reduce((sum, part) => sum + part.length, head.length));
  let at = 0;
  for (const part of [head, ...blocks]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Reads a .ase file. RGB, greyscale, Lab and CMYK are understood; CMYK without a print profile is an estimate, and so is a Lab colour that no screen can show. */
export function readAse(bytes: Uint8Array): SwatchFile & { estimated: number; /** The file ends before its last block does. */ cutShort: boolean } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || view.getUint32(0) !== 0x41534546) throw new Error("Not a swatch exchange file");
  const file = { title: "", swatches: [] as Swatch[], unread: 0, estimated: 0, cutShort: false };
  let at = 12;
  while (at < bytes.length) {
    const end = at + 6 <= bytes.length ? at + 6 + view.getUint32(at + 2) : Number.POSITIVE_INFINITY;
    if (end > bytes.length) {
      file.cutShort = true;
      break;
    }
    const type = view.getUint16(at);
    if (type === GROUP || type === COLOR) {
      const letters = view.getUint16(at + 6);
      let name = "";
      let from = at + 8;
      for (let i = 0; i < letters && from + 2 <= end; i++, from += 2) name += String.fromCharCode(view.getUint16(from));
      name = oneLine(name);
      if (type === GROUP) file.title ||= name;
      else if (from + 8 <= end) {
        const model = String.fromCharCode(...bytes.subarray(from, from + 4)).trim().toUpperCase();
        const values: number[] = [];
        for (let i = from + 4; i + 4 <= end && values.length < 4; i += 4) values.push(view.getFloat32(i));
        const found = fromModel(model, values);
        if (found) file.swatches.push({ name, hex: found.hex });
        else file.unread += 1;
        if (found?.rough) file.estimated += 1;
      }
    }
    at = end;
  }
  return file;
}

function fromModel(model: string, values: number[]): { hex: string; rough: boolean } | null {
  const part = (value: number) => clamp(value, 0, 1);
  const screen = (r: number, g: number, b: number) => rgbToHex({ r: r * 255, g: g * 255, b: b * 255 });
  const [a, b, c, k] = values;
  // A damaged file can hold four bytes that are no number.
  const has = (count: number) => values.length >= count && values.slice(0, count).every(Number.isFinite);
  if (model === "RGB" && has(3)) return { hex: screen(part(a), part(b), part(c)), rough: false };
  if (model === "GRAY" && has(1)) return { hex: screen(part(a), part(a), part(a)), rough: false };
  if (model === "CMYK" && has(4)) return { hex: screen((1 - part(a)) * (1 - part(k)), (1 - part(b)) * (1 - part(k)), (1 - part(c)) * (1 - part(k))), rough: true };
  // Lightness is written as 0 to 1, by some programs as 0 to 100.
  if (model === "LAB" && has(3)) {
    const { hex, toned } = fit(labToLinear(a <= 1 ? a * 100 : a, b, c));
    return { hex, rough: toned };
  }
  return null;
}

/** A GIMP palette. Inkscape, Krita, Scribus and Aseprite read the same file. */
export function toGpl(title: string, swatches: readonly Swatch[]): string {
  const rows = swatches.map(({ name, hex }) => {
    const { r, g, b } = hexToRgb(hex);
    return `${[r, g, b].map((value) => String(value).padStart(3)).join(" ")}\t${oneLine(name) || hex}`;
  });
  return `GIMP Palette\nName: ${oneLine(title) || "Palette"}\nColumns: ${Math.min(swatches.length, 10)}\n#\n${rows.join("\n")}\n`;
}

export function readGpl(text: string): SwatchFile {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
  if (!/^GIMP Palette\s*$/.test(lines[0] ?? "")) throw new Error("Not a GIMP palette");
  const title = oneLine(lines.find((line) => /^Name:/.test(line))?.slice(5) ?? "");
  // Aseprite writes a fourth number between the colour and its name: how opaque it is.
  const four = lines.some((line) => /^Channels:\s*RGBA\s*$/i.test(line));
  let unread = 0;
  const swatches = lines.slice(1).flatMap((line) => {
    const row = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*))?$/.exec(line);
    if (!row) return [];
    const [r, g, b] = row.slice(1, 4).map(Number);
    if (Math.max(r, g, b) > 255) {
      unread += 1;
      return [];
    }
    const [, opaque, rest] = (four && /^(\d{1,3})(?:\s+(.*))?$/.exec(row[4] ?? "")) || [null, "255", row[4]];
    // The first place of a sprite's palette is often nothing at all, written as see-through black.
    return Number(opaque) === 0 ? [] : [{ name: oneLine(rest ?? ""), hex: rgbToHex({ r, g, b }) }];
  });
  return { title, swatches, unread };
}
