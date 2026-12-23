// The whole site wears the current palette, as CSS variables on <html>. They have to be there before
// the first paint, so the functions below are also printed into the page as text (see Dress.tsx).
// For that they may use nothing from outside themselves: no imports, no constants of this file.

/** The palette of this tab, with the address it was written under. Survives a reload, and two tabs don't disturb each other. */
export const TAB_KEY = "palettelab:tab:v1";
/** The palette of the last visit, with its name, its locks and the harmony that was chosen. */
export const DEVICE_KEY = "palettelab:palette:v1";
/** The palette that is open in the classic design. It belongs to that one, and is only read here: see classic.ts. */
export const CLASSIC_PALETTE = "palettelab:current:v1";

/**
 * Every colour of the palette with the ink that can be read on it, and five fields for pictures made
 * of it. Ink is the palette's own best colour from 4.5:1, otherwise black or white.
 *
 *   --n               how many colours there are
 *   --c0 … --c9       the colours, --i0 … --i9 the ink on each; places beyond the last one repeat it
 *   --dark --loud --mid --soft --light   five fields: the darkest, the three with the most colour, the lightest
 *   --dark-ink, --dark-1 … --dark-4      the ink on a field, and four other colours that stand out from it and each other
 *   --dark-1-ink … --dark-4-ink          the ink on those
 */
export function paint(colors: readonly string[]): Record<string, string> {
  const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  const linear = (value: number) => (value <= 10.31475 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  const luminance = (hex: string) => 0.2126 * linear(channel(hex, 1)) + 0.7152 * linear(channel(hex, 3)) + 0.0722 * linear(channel(hex, 5));
  const contrast = (one: string, other: string) => {
    const [a, b] = [luminance(one), luminance(other)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const best = (ground: string, from: readonly string[]) => from.reduce((a, b) => (contrast(b, ground) > contrast(a, ground) ? b : a));
  const inkOn = (ground: string) => {
    const own = best(ground, colors);
    return contrast(own, ground) >= 4.5 ? own : best(ground, ["#000000", "#ffffff"]);
  };
  const apart = (one: string, other: string) => Math.hypot(1.4 * (channel(one, 1) - channel(other, 1)), 2 * (channel(one, 3) - channel(other, 3)), 1.5 * (channel(one, 5) - channel(other, 5)));
  const loudness = (hex: string) => {
    const all = [channel(hex, 1), channel(hex, 3), channel(hex, 5)];
    return Math.max(...all) - Math.min(...all);
  };

  const out: Record<string, string> = { "--n": String(colors.length) };
  for (let i = 0; i < 10; i++) {
    const color = colors[Math.min(i, colors.length - 1)];
    out[`--c${i}`] = color;
    out[`--i${i}`] = inkOn(color);
  }

  const byLight = Array.from(colors).sort((a, b) => luminance(a) - luminance(b));
  const [dark, light] = [byLight[0], byLight[byLight.length - 1]];
  const loud = byLight.slice(1, -1).sort((a, b) => loudness(b) - loudness(a));
  const fields = [dark, loud[0] || light, loud[1] || dark, loud[2] || light, light];
  fields.forEach((field, index) => {
    const name = ["--dark", "--loud", "--mid", "--soft", "--light"][index];
    out[name] = field;
    out[`${name}-ink`] = inkOn(field);
    const taken = [field];
    const others = colors.filter((color) => apart(color, field) > 24);
    for (let i = 1; i <= 4; i++) {
      const left = others.filter((color) => taken.indexOf(color) < 0);
      const next = i === 1 && left.length ? best(field, left) : left.sort((a, b) => Math.min(...taken.map((one) => apart(b, one))) - Math.min(...taken.map((one) => apart(a, one))))[0];
      // A small palette has to use its colours twice.
      const color = next || (others.length ? taken[1 + ((i - 1) % (taken.length - 1))] : inkOn(field));
      out[`${name}-${i}`] = color;
      out[`${name}-${i}-ink`] = inkOn(color);
      if (next) taken.push(next);
    }
  });
  return out;
}

/**
 * The palette to start with: the one of a link, of this tab, of the last visit, or the one that is open
 * in the classic design. Null for none. A tab writes its own palette into its address a moment after each
 * change, so its own note is newer than the address it was written under.
 */
export function opening(hash: string, tab: string | null, device: string | null, classic: string | null): string[] | null {
  const clean = (list: unknown): string[] =>
    (Array.isArray(list) ? list : [])
      .map((entry) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(entry)))
      .filter((match) => match !== null)
      .map((match) => match[1].toLowerCase())
      .map((hex) => `#${hex.length === 3 ? hex.replace(/./g, "$&$&") : hex}`)
      .slice(0, 10);
  const parse = (text: string | null): unknown => {
    try {
      return JSON.parse(text || "null");
    } catch {
      return null;
    }
  };
  // The palette the classic design begins with. It keeps that, and writes it into its address, as soon as
  // somebody looks at its generator, so it counts for nothing when it comes from there.
  const untouched = (colors: string[]) => colors.join() === "#1f2a44,#5b4fe9,#ff6b5a,#ffc145,#f6f1e7";
  const there = clean(parse(classic));
  const own = (parse(tab) || {}) as { colors?: unknown; hash?: unknown };
  const last = (parse(device) || {}) as { colors?: unknown };
  const link = /[#&]p=([^&]+)/.exec(hash);
  const read = link ? clean(link[1].split(/[-,]/)) : [];
  const linked = untouched(read) && untouched(there) ? [] : read;
  const lists = [own.hash === hash ? clean(own.colors) : linked, linked, clean(own.colors), clean(last.colors), untouched(there) ? [] : there];
  return lists.find((list) => list.length > 1) || null;
}

/** Dresses the page in that palette. `data-own` on <html> says that the markup still speaks of the standard one. */
export function dress(painted: typeof paint, open: typeof opening, tabKey: string, deviceKey: string, classicKey: string): void {
  const read = (get: () => string | null) => {
    try {
      return get();
    } catch {
      return null;
    }
  };
  const colors = open(
    location.hash,
    read(() => sessionStorage.getItem(tabKey)),
    read(() => localStorage.getItem(deviceKey)),
    read(() => localStorage.getItem(classicKey)),
  );
  if (!colors) return;
  const root = document.documentElement;
  const values = painted(colors);
  for (const name of Object.keys(values)) root.style.setProperty(name, values[name]);
  root.setAttribute("data-own", "");
}
