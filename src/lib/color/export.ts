import { readableOn } from "./contrast";
import { formatColor, formatHsl, formatOklch, formatRgb, type Notation } from "./convert";
import { colorName, slugify } from "./names";

/** One exported colour: `name` is the variable name (kebab-case), `label` a human description. */
export type ExportColor = { name: string; label: string; hex: string };

export type CodeFormat = "css" | "tailwind" | "scss" | "json";
export type ImageFormat = "svg" | "png";

export const CODE_FORMATS: { id: CodeFormat; label: string; ext: string; mime: string }[] = [
  { id: "css", label: "CSS", ext: "css", mime: "text/css" },
  { id: "tailwind", label: "Tailwind v4", ext: "css", mime: "text/css" },
  { id: "scss", label: "SCSS", ext: "scss", mime: "text/x-scss" },
  { id: "json", label: "JSON", ext: "json", mime: "application/json" },
];

/** Names palette colours `prefix-1`, `prefix-2`, … */
export function paletteToExport(colors: string[], prefix: string): ExportColor[] {
  const p = slugify(prefix, "palette");
  return colors.map((hex, i) => ({ name: `${p}-${i + 1}`, label: colorName(hex), hex }));
}

/** Names scale colours `name-50` … `name-950`. */
export function scaleToExport(steps: { step: number; hex: string }[], name: string): ExportColor[] {
  const p = slugify(name, "brand");
  return steps.map((s) => ({ name: `${p}-${s.step}`, label: `${s.step}`, hex: s.hex }));
}

export function toCss(colors: ExportColor[], notation: Notation): string {
  const lines = colors.map((c) => `  --${c.name}: ${formatColor(c.hex, notation)}; /* ${c.label} */`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

export function toTailwind(colors: ExportColor[], notation: Notation): string {
  const lines = colors.map((c) => `  --color-${c.name}: ${formatColor(c.hex, notation)};`);
  const example = colors[0]?.name ?? "palette-1";
  return `/* Tailwind CSS v4: paste below @import "tailwindcss"; then use bg-${example}, text-${example}, … */\n@theme {\n${lines.join("\n")}\n}\n`;
}

export function toScss(colors: ExportColor[], notation: Notation, mapName: string): string {
  const vars = colors.map((c) => `$${c.name}: ${formatColor(c.hex, notation)}; // ${c.label}`);
  const map = colors.map((c) => `  "${c.name}": $${c.name},`);
  // The map must not take the name of one of the colours (a palette called "Palette 1" did).
  let mapVar = slugify(mapName, "palette");
  if (colors.some((c) => c.name === mapVar)) mapVar += "-map";
  return `${vars.join("\n")}\n\n$${mapVar}: (\n${map.join("\n")}\n);\n`;
}

export function toJson(colors: ExportColor[], title: string): string {
  return (
    JSON.stringify(
      {
        name: title,
        colors: colors.map((c) => ({
          name: c.name,
          label: c.label,
          hex: c.hex.toUpperCase(),
          rgb: formatRgb(c.hex),
          hsl: formatHsl(c.hex),
          oklch: formatOklch(c.hex),
        })),
      },
      null,
      2,
    ) + "\n"
  );
}

export function toCode(format: CodeFormat, colors: ExportColor[], notation: Notation, title: string): string {
  switch (format) {
    case "css":
      return toCss(colors, notation);
    case "tailwind":
      return toTailwind(colors, notation);
    case "scss":
      return toScss(colors, notation, title);
    case "json":
      return toJson(colors, title);
  }
}

const SHEET = { width: 1200, height: 630, pad: 48, header: 92, gap: 0, radius: 20 };

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A 1200×630 swatch sheet as a standalone SVG document. */
export function toSvg(colors: ExportColor[], title: string): string {
  const { width, height, pad, header, radius } = SHEET;
  const innerW = width - pad * 2;
  const top = pad + header;
  const swatchH = height - top - pad;
  const w = innerW / colors.length;
  const fontMono = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
  const fontSans = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const small = colors.length > 7;
  const rects = colors
    .map((c, i) => {
      const x = pad + i * w;
      const fg = readableOn(c.hex);
      return [
        `    <rect x="${x.toFixed(2)}" y="${top}" width="${(w + 0.5).toFixed(2)}" height="${swatchH}" fill="${c.hex}"/>`,
        `    <text x="${(x + 16).toFixed(2)}" y="${top + swatchH - 44}" fill="${fg}" font-family="${fontMono}" font-size="${small ? 15 : 20}" font-weight="600">${c.hex.toUpperCase()}</text>`,
        `    <text x="${(x + 16).toFixed(2)}" y="${top + swatchH - 20}" fill="${fg}" fill-opacity="0.75" font-family="${fontSans}" font-size="${small ? 11 : 14}">${escapeXml(c.label)}</text>`,
      ].join("\n");
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <text x="${pad}" y="${pad + 34}" fill="#111114" font-family="${fontSans}" font-size="34" font-weight="700">${escapeXml(title)}</text>
  <text x="${pad}" y="${pad + 64}" fill="#6b6b76" font-family="${fontSans}" font-size="16">${colors.length} colours · made with PaletteLab</text>
  <clipPath id="sheet"><rect x="${pad}" y="${top}" width="${innerW}" height="${swatchH}" rx="${radius}"/></clipPath>
  <g clip-path="url(#sheet)">
${rects}
  </g>
</svg>
`;
}

/** Draws the same swatch sheet on a canvas (2× for sharp output) and returns it as a PNG blob. */
export function toPng(colors: ExportColor[], title: string, scale = 2): Promise<Blob> {
  const { width, height, pad, header, radius } = SHEET;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is not available in this browser."));
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  const fontMono = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
  const fontSans = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#111114";
  ctx.font = `700 34px ${fontSans}`;
  ctx.fillText(title, pad, pad + 34);
  ctx.fillStyle = "#6b6b76";
  ctx.font = `16px ${fontSans}`;
  ctx.fillText(`${colors.length} colours · made with PaletteLab`, pad, pad + 64);

  const innerW = width - pad * 2;
  const top = pad + header;
  const swatchH = height - top - pad;
  const w = innerW / colors.length;
  const small = colors.length > 7;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, top, innerW, swatchH, radius);
  ctx.clip();
  colors.forEach((c, i) => {
    const x = pad + i * w;
    ctx.fillStyle = c.hex;
    ctx.fillRect(x, top, w + 0.5, swatchH);
    const fg = readableOn(c.hex);
    ctx.fillStyle = fg;
    ctx.font = `600 ${small ? 15 : 20}px ${fontMono}`;
    ctx.fillText(c.hex.toUpperCase(), x + 16, top + swatchH - 44);
    ctx.globalAlpha = 0.75;
    ctx.font = `${small ? 11 : 14}px ${fontSans}`;
    ctx.fillText(c.label, x + 16, top + swatchH - 20);
    ctx.globalAlpha = 1;
  });
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create the PNG."))), "image/png");
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(text: string, filename: string, mime: string) {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename);
}
