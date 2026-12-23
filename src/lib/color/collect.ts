// Finds the colours in any text: a style sheet, an SVG, a JSON file, a mail.
import { deltaE } from "./convert";
import { CSS_NAMES } from "./css-names";
import { readColor } from "./parse";

export type Found = {
  hex: string;
  /** How often it stands in the text. */
  count: number;
  /** The variable, property or swatch it was first seen under. */
  from: string;
};
export type Collected = {
  colors: Found[];
  /** How many places asked for transparency, which a palette cannot keep. */
  seeThrough: number;
  /** How many places asked for a colour that ordinary screens cannot show. */
  toned: number;
  /** How many places do not count, because they are in a comment or cannot be seen at all. */
  leftOut: number;
};

const FUNCTIONS = "rgba?|hsla?|hwb|lab|lch|oklab|oklch|color";
const TOKEN = new RegExp(`#[0-9a-f]{3,8}(?![\\w-])|(?<![\\w-])(?:${FUNCTIONS})\\([^()]{3,80}\\)|(?<![\\w-])0x[0-9a-f]{6}(?![0-9a-f])`, "gi");
/** "color: tomato", "--brand = teal", "fill='navy'", "primary": "gold". A name is only looked for where a word begins, or a word of 60 000 letters would be read 60 000 times. */
const ASSIGNED = /(["']?)(?<![\w$@-])([\w$@-]+)\1\s*[:=]\s*("[^"\n]*"|'[^'\n]*'|(?:(?!,\s*["']?[\w$-]+["']?\s*:)[^;{}\n])+)/g;
/** Values that can mix a colour with other words. Elsewhere a name counts only when it stands alone. */
const PAINTS = /^(--|\$|@)|colou?r|background|border|outline|fill|stroke|shadow|gradient|decoration|accent|caret/i;
/** What stands here is a name for something else, even when it is called "red". */
const NAMES_THINGS = /^(name|title|label|id|class|className|key|family|\$?description|\$deprecated|comment|content|alt|href|src)$|-name$|font|animation|grid|transition|counter/i;

const nameOf = (raw: string): string => raw.replace(/^["']|["']$/g, "");

/** The variable or property that a value at this place belongs to. */
function ownerAt(text: string, at: number): string {
  const before = text.slice(Math.max(0, at - 160), at);
  const line = before.slice(Math.max(before.lastIndexOf(";"), before.lastIndexOf("{"), before.lastIndexOf("}"), before.lastIndexOf("\n")) + 1);
  const sign = Math.max(line.lastIndexOf(":"), line.lastIndexOf("="));
  return /(["']?)(?<![\w$@-])([\w$@-]+)\1\s*$/.exec(line.slice(0, Math.max(0, sign)))?.[2] ?? "";
}

/** Where the remarks of a style sheet, a page or a script stand, as [from, to]. One that never ends is none. */
function remarksIn(text: string): [number, number][] {
  const list: [number, number][] = [];
  const endless = new Set<string>();
  const begin = /\/\*|<!--|\/\//g;
  for (let match = begin.exec(text); match; match = begin.exec(text)) {
    const [from, mark] = [match.index, match[0]];
    let to = 0;
    if (mark === "//") {
      // Behind a finished line or on one of its own. In "#0f6e74 // #ffd34d" the strokes only separate, in "https://" they mean nothing.
      if (!/(^|[\n;{},])[ \t]*$/.test(text.slice(Math.max(0, from - 40), from))) continue;
      to = text.indexOf("\n", from);
      if (to < 0) to = text.length;
    } else {
      const end = mark === "/*" ? "*/" : "-->";
      const at = endless.has(end) ? -1 : text.indexOf(end, from + mark.length);
      if (at < 0) {
        endless.add(end);
        continue;
      }
      to = at + end.length;
    }
    list.push([from, to]);
    begin.lastIndex = to;
  }
  return list;
}

/** Whether "#abc" at this place is an address or a selector rather than a colour. */
function isAddress(text: string, at: number, token: string): boolean {
  const before = text.slice(Math.max(0, at - 24), at);
  // Part of a word, of a web address, or of a character written as a number.
  if (/[\w&/?=]$/.test(before) && !/=$/.test(before)) return true;
  if (/(url\(\s*["']?|href\s*=\s*["']?|for\s*=\s*["']?|id\s*=\s*["']?)$/i.test(before)) return true;
  const after = text.slice(at + token.length, at + token.length + 300);
  if (/^[^;{}"'()]*\{/.test(after)) return true;
  // "issue #123": a number in running text. "#333" is a grey that people do write.
  return /^#(\d{3,4})$/.test(token) && !/^#(\d)\1+$/.test(token) && /[\p{L}\d.]\s+$/u.test(before);
}

export function collectColors(source: string): Collected {
  let seeThrough = 0;
  let toned = 0;
  let leftOut = 0;
  // Remarks are blanked out in place, so that positions stay true. "%23" is how a "#" is written inside a data address.
  let plain = "";
  let read = 0;
  for (const [from, to] of remarksIn(source)) {
    const remark = source.slice(from, to);
    for (const { 0: token, index } of remark.matchAll(TOKEN)) if (!(token.startsWith("#") && isAddress(remark, index, token)) && readColor(token)) leftOut += 1;
    plain += source.slice(read, from) + remark.replace(/[^\n]/g, " ");
    read = to;
  }
  const text = (plain + source.slice(read)).replace(/%23(?=[0-9a-f]{3,8}\b)/gi, "  #");
  const found = new Map<string, Found & { at: number }>();
  const add = (token: string, at: number, from: string) => {
    const color = readColor(token);
    if (!color) return;
    // "transparent black" is how many style sheets write nothing at all.
    if (color.alpha === 0) {
      leftOut += 1;
      return;
    }
    if (color.alpha < 1) seeThrough += 1;
    if (color.toned) toned += 1;
    const known = found.get(color.hex);
    if (known) {
      known.count += 1;
      if (at < known.at) Object.assign(known, { at, from: from || known.from });
    } else found.set(color.hex, { hex: color.hex, count: 1, from, at });
  };

  for (const match of text.matchAll(TOKEN)) {
    const token = match[0];
    if (token.startsWith("#") && isAddress(text, match.index, token)) continue;
    add(/^0x/i.test(token) ? `#${token.slice(2)}` : token, match.index, ownerAt(text, match.index));
  }

  const words = (value: string, at: number, from: string) => {
    for (const word of value.matchAll(/(?<![\w#$@.-])[a-z]{3,20}(?![\w(.-])/gi)) if (CSS_NAMES.has(word[0].toLowerCase())) add(word[0], at + word.index, from);
  };
  for (const match of text.matchAll(ASSIGNED)) {
    const [whole, , property, raw] = match;
    if (NAMES_THINGS.test(property)) continue;
    const value = nameOf(raw.trim());
    const at = match.index + whole.length - raw.length;
    if (PAINTS.test(property)) words(raw.replace(/url\([^)]*\)/gi, (address) => " ".repeat(address.length)), at, property);
    else if (CSS_NAMES.has(value.toLowerCase())) add(value, at, property);
  }
  // A plain list, such as "tomato, teal and #fc0", also line by line with a dash or a dot: here every word is meant as a colour.
  const rest = text.replace(TOKEN, " ").split(/[\s,;|/]+/).filter((word) => word && !/^(and|or|with|[-–•*+&])$/i.test(word));
  if (rest.length && rest.every((word) => CSS_NAMES.has(word.toLowerCase()))) words(text, 0, "");

  const colors = [...found.values()].sort((a, b) => b.count - a.count || a.at - b.at).map(({ hex, count, from }) => ({ hex, count, from }));
  return { colors, seeThrough, toned, leftOut };
}

/** The most frequent colours without near doubles: what a palette of at most `most` would start from. */
export function pickDistinct(colors: readonly Found[], most: number, apart = 0.035): string[] {
  const picked: string[] = [];
  for (const { hex } of colors) {
    if (picked.length >= most) break;
    if (picked.every((other) => deltaE(hex, other) >= apart)) picked.push(hex);
  }
  return picked;
}
