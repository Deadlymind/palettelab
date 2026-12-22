import { locale, rtl, t } from "@/i18n";
import { paint } from "@/lib/palette/paint";
import { formatColor, formatHsl, formatOklch, formatRgb, hexToRgb, type Notation } from "./convert";
import { colorName, slugify } from "./names";
import type { Theme, ThemeId, Themes } from "./roles";
import { toAse, toGpl } from "./swatches";

/** One colour on its way out: `name` is the name of the variable, `label` what a person calls it. */
export type ExportColor = { name: string; label: string; hex: string };

export type FormatId = "css" | "tailwind" | "scss" | "json" | "tokens" | "ase" | "gpl" | "svg" | "png";
export type Format = { id: FormatId; label: string; ending: string; type: string; about: string };

/** Everything a palette can become, in the order of the list. */
export const FORMATS: readonly Format[] = [
  { id: "css", label: "CSS variables", ending: "css", type: "text/css", about: "Custom properties on :root, ready for any style sheet." },
  { id: "tailwind", label: "Tailwind CSS", ending: "tailwind.css", type: "text/css", about: "A theme block for Tailwind CSS 4." },
  { id: "scss", label: "SCSS", ending: "scss", type: "text/x-scss", about: "Variables, and a map to loop over." },
  { id: "json", label: "JSON", ending: "json", type: "application/json", about: "Every colour in four notations, for scripts." },
  { id: "tokens", label: "Design tokens", ending: "tokens.json", type: "application/json", about: "The format of the Design Tokens Community Group, for Figma, Style Dictionary and others." },
  { id: "ase", label: "Adobe swatches", ending: "ase", type: "application/octet-stream", about: "For Photoshop, Illustrator, InDesign and Affinity." },
  { id: "gpl", label: "GIMP palette", ending: "gpl", type: "text/plain", about: "For GIMP, Inkscape, Krita and Aseprite." },
  { id: "svg", label: "SVG sheet", ending: "svg", type: "image/svg+xml", about: "A swatch sheet that stays sharp at any size." },
  { id: "png", label: "PNG sheet", ending: "png", type: "image/png", about: "The same sheet as a picture, 2400 × 1260 pixels." },
];
export const formatOf = (id: FormatId): Format => FORMATS.find((format) => format.id === id) as Format;

/** Formats in which the notation of a colour can be chosen. */
export const hasNotation = (id: FormatId): boolean => id === "css" || id === "tailwind" || id === "scss";
/** Formats that are text, to be shown and copied. */
export const isCode = (id: FormatId): boolean => id !== "ase" && id !== "svg" && id !== "png";

/** Names the colours of a palette `prefix-1`, `prefix-2`, … */
export function paletteToExport(colors: readonly string[], prefix: string): ExportColor[] {
  const name = slugify(prefix, "palette");
  return colors.map((hex, i) => ({ name: `${name}-${i + 1}`, label: colorName(hex), hex }));
}

/** Names the steps of a scale `name-50` … `name-950`. */
export function scaleToExport(steps: readonly { step: number; hex: string }[], name: string): ExportColor[] {
  const base = slugify(name, "brand");
  return steps.map(({ step, hex }) => ({ name: `${base}-${step}`, label: String(step), hex }));
}

export function toCss(colors: readonly ExportColor[], notation: Notation): string {
  const lines = colors.map(({ name, hex, label }) => `  --${name}: ${formatColor(hex, notation)}; /* ${label} */`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

export function toTailwind(colors: readonly ExportColor[], notation: Notation): string {
  const lines = colors.map(({ name, hex }) => `  --color-${name}: ${formatColor(hex, notation)};`);
  const example = colors[0]?.name ?? "palette-1";
  const hint = t("Tailwind CSS v4: paste below {statement} then use {background}, {text}, …", {
    statement: '@import "tailwindcss";',
    background: `bg-${example}`,
    text: `text-${example}`,
  });
  return `/* ${hint} */\n@theme {\n${lines.join("\n")}\n}\n`;
}

export function toScss(colors: readonly ExportColor[], notation: Notation, title: string): string {
  const vars = colors.map(({ name, hex, label }) => `$${name}: ${formatColor(hex, notation)}; // ${label}`);
  const map = colors.map(({ name }) => `  "${name}": $${name},`);
  // The map must not take the name of one of the colours (a palette called "Palette 1" did).
  let mapName = slugify(title, "palette");
  if (colors.some(({ name }) => name === mapName)) mapName += "-map";
  return `${vars.join("\n")}\n\n$${mapName}: (\n${map.join("\n")}\n);\n`;
}

export function toJson(colors: readonly ExportColor[], title: string): string {
  const list = colors.map(({ name, label, hex }) => ({ name, label, hex: hex.toUpperCase(), rgb: formatRgb(hex), hsl: formatHsl(hex), oklch: formatOklch(hex) }));
  return `${JSON.stringify({ name: title, colors: list }, null, 2)}\n`;
}

/** A colour as the Design Tokens format of 2025 wants it: a colour space and its parts, with hex for older readers. */
function token(hex: string, description?: string) {
  const { r, g, b } = hexToRgb(hex);
  const components = [r, g, b].map((value) => Number((value / 255).toFixed(4)));
  return { $value: { colorSpace: "srgb", components, alpha: 1, hex }, ...(description ? { $description: description } : {}) };
}

/** Numbers and names in lists that people read should stay on one line. */
const compact = (json: string): string => json.replace(/\[\s+([\d.,\s]+?)\s+\]/g, (_, list: string) => `[${list.replace(/\s+/g, " ")}]`);

export function toTokens(colors: readonly ExportColor[], group: string): string {
  const name = slugify(group, "palette");
  const entries = colors.map((color) => [color.name, token(color.hex, color.label)]);
  return `${compact(JSON.stringify({ [name]: { $type: "color", ...Object.fromEntries(entries) } }, null, 2))}\n`;
}

/** Both themes of an interface as design tokens, one group for each. */
export function themesToTokens(themes: Themes): string {
  const group = (theme: Theme) => ({ $type: "color", ...Object.fromEntries(Object.entries(theme).map(([role, hex]) => [role, token(hex)])) });
  const groups = Object.fromEntries((["light", "dark"] as ThemeId[]).map((id) => [id, group(themes[id])]));
  return `${compact(JSON.stringify(groups, null, 2))}\n`;
}

export type Sheet = { colors: readonly ExportColor[]; title: string; notation: Notation; prefix: string };

/** The text of a format, exactly as it is copied and saved. Only for formats that are text. */
export function toText(id: FormatId, { colors, title, notation, prefix }: Sheet): string {
  switch (id) {
    case "css":
      return toCss(colors, notation);
    case "tailwind":
      return toTailwind(colors, notation);
    case "scss":
      return toScss(colors, notation, title);
    case "json":
      return toJson(colors, title);
    case "tokens":
      return toTokens(colors, prefix);
    case "gpl":
      return toGpl(title, colors.map(({ label, hex }) => ({ name: label, hex })));
    case "svg":
      return toSvg(colors, title);
    default:
      throw new Error(`${id} is not text`);
  }
}

export async function toBlob(id: FormatId, sheet: Sheet): Promise<Blob> {
  const { type } = formatOf(id);
  if (id === "png") return toPng(sheet.colors, sheet.title);
  if (id === "ase") return new Blob([toAse(sheet.title, sheet.colors.map(({ label, hex }) => ({ name: label, hex })))], { type });
  return new Blob([toText(id === "scss" ? "css" : id, sheet)], { type: `${type};charset=utf-8` });
}

/* The swatch sheet: colours from edge to edge, and a white label below, like a chip of paint. */
const SHEET = { width: 1200, height: 630, label: 112, pad: 28 };
const FONT = "'Familjen Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

type Mark = { text: string; x: number; y: number; size: number; weight: number; fill: string; max: number; code: boolean };
/** One description of the sheet for both the drawing and the picture. */
function layout(colors: readonly ExportColor[], title: string): { bars: { x: number; width: number; fill: string }[]; marks: Mark[] } {
  const { width, height, label, pad } = SHEET;
  const values = paint(colors.map(({ hex }) => hex));
  const back = rtl();
  const step = width / colors.length;
  const inset = Math.min(pad, step * 0.12);
  const size = Math.min(30, step * 0.17);
  const bars = colors.map(({ hex }, i) => ({ x: Math.round((back ? colors.length - 1 - i : i) * step), width: Math.ceil(step), fill: hex }));
  const marks = colors.flatMap(({ hex, label: name }, i): Mark[] => {
    const x = bars[i].x + (back ? step - inset : inset);
    const fill = values[`--i${i}`];
    const bottom = height - label - pad;
    const small = Math.max(11, size * 0.6);
    return [
      { text: hex.toUpperCase(), x, y: bottom - small * 1.35, size, weight: 700, fill, max: step - inset * 2, code: true },
      { text: name, x, y: bottom, size: small, weight: 500, fill, max: step - inset * 2, code: false },
    ];
  });
  marks.push({ text: title, x: back ? width - pad : pad, y: height - label / 2 + 13, size: 38, weight: 700, fill: "#000000", max: width - pad * 2, code: false });
  return { bars, marks };
}

const escapeXml = (text: string) =>
  // Half of a pair of code units, or a sign that XML forbids, must not break the file.
  text
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "\ufffd")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Keeps a long name inside its column, also in scripts with wide letters. */
function squeeze(text: string, size: number, max: number): string {
  const units = Array.from(text).reduce((sum, sign) => sum + (sign.charCodeAt(0) >= 0x2e80 ? 1 : 0.6), 0);
  return units * size > max ? ` textLength="${max.toFixed(1)}" lengthAdjust="spacingAndGlyphs"` : "";
}

export function toSvg(colors: readonly ExportColor[], title: string): string {
  const { width, height, label } = SHEET;
  const { bars, marks } = layout(colors, title);
  const direction = rtl() ? "rtl" : "ltr";
  const rects = bars.map(({ x, width: wide, fill }) => `  <rect x="${x}" width="${wide}" height="${height - label}" fill="${fill}"/>`);
  const texts = marks.map(
    ({ text, x, y, size, weight, fill, max, code }) =>
      // The start of a line is on the right in Arabic and Urdu; a hex value is still written from left to right.
      `  <text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" font-size="${size.toFixed(1)}" font-weight="${weight}"${code && direction === "rtl" ? ' direction="ltr" text-anchor="end"' : ""}${squeeze(text, size, max)}>${escapeXml(text)}</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" xml:lang="${escapeXml(locale())}" direction="${direction}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
${rects.join("\n")}
${texts.join("\n")}
</svg>
`;
}

/** The same sheet as a picture, twice as large so that it stays sharp. */
export async function toPng(colors: readonly ExportColor[], title: string, scale = 2): Promise<Blob> {
  const { width, height, label } = SHEET;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser has no canvas");
  const family = getComputedStyle(document.body).fontFamily || FONT;
  // A font that no text on the page uses yet would be missing in the picture.
  await Promise.allSettled([500, 700].map((weight) => document.fonts.load(`${weight} 30px ${family}`)));
  const { bars, marks } = layout(colors, title);
  context.scale(scale, scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  for (const { x, width: wide, fill } of bars) {
    context.fillStyle = fill;
    context.fillRect(x, 0, wide, height - label);
  }
  const back = rtl();
  for (const { text, x, y, size, weight, fill, max, code } of marks) {
    context.fillStyle = fill;
    context.font = `${weight} ${size}px ${family}`;
    context.direction = back && !code ? "rtl" : "ltr";
    context.textAlign = back ? "right" : "left";
    context.fillText(text, x, y, max);
  }
  const { picture } = await import("@/kit/picture");
  return picture(canvas);
}
