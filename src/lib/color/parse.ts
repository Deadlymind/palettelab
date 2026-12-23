import { CSS_NAMES } from "./css-names";
import { clamp, hslToRgb, linearToOklab, linearToSrgb, normalizeHex, type Notation, oklabToOklch, oklabToLinear, oklchToOklab, oklchToRgb, rgbToHex, srgbToLinear } from "./convert";

/** `alpha` is what the text asked for; palettes are opaque, so `hex` leaves it out. `toned` is true when it asked for more than a screen can show. */
export type ReadColor = { hex: string; alpha: number; toned: boolean };

type Triple = [number, number, number];

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/;

/** A number, or a percentage of `whole`. "none" counts as nothing. NaN for anything else. */
function amount(part: string, whole: number): number {
  if (part === "none") return 0;
  if (part.endsWith("%")) return NUMBER.test(part.slice(0, -1)) ? (Number.parseFloat(part) / 100) * whole : Number.NaN;
  return NUMBER.test(part) ? Number.parseFloat(part) : Number.NaN;
}

/** Degrees. A hue may carry a unit: 0.5turn, 200grad and 3.14159rad are all half way round. */
function angle(part: string): number {
  if (part === "none") return 0;
  const unit = /(deg|grad|rad|turn)$/.exec(part)?.[1] ?? "";
  const value = unit ? part.slice(0, -unit.length) : part;
  if (!NUMBER.test(value)) return Number.NaN;
  const size = { "": 1, deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 }[unit] as number;
  return Number.parseFloat(value) * size;
}

const times = (m: readonly number[], [x, y, z]: Triple): Triple => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
const XYZ_TO_RGB = [3.2409699419045213, -1.5373831775700935, -0.4986107602930033, -0.9692436362808798, 1.8759675015077206, 0.04155505740717561, 0.05563007969699361, -0.20397695888897657, 1.0569715142428786];
/** Bradford adaptation from the D50 white of print to the D65 white of screens. */
const D50_TO_D65 = [0.955473421488075, -0.02309845494876471, 0.06325924320057072, -0.0283697093338637, 1.0099953980813041, 0.021041441191917323, 0.012314014864481998, -0.020507649298898964, 1.330365926242124];
const P3_TO_XYZ = [0.4865709486482162, 0.26566769316909306, 0.1982172852343625, 0.2289745640697488, 0.6917385218365064, 0.079286914093745, 0, 0.04511338185890264, 1.043944368900976];
const A98_TO_XYZ = [0.5766690429101305, 0.1855582379065463, 0.1882286462349947, 0.29734497525053605, 0.6273635662554661, 0.07529145849399788, 0.02703136138641234, 0.07068885253582723, 0.9913375368376388];
const REC2020_TO_XYZ = [0.6369580483012914, 0.14461690358620832, 0.1688809751641721, 0.2627002120112671, 0.6779980715188708, 0.05930171646986196, 0, 0.028072693049087428, 1.060985057710791];
/** Measured under D50, unlike the other three. */
const PROPHOTO_TO_XYZ = [0.7977666449006423, 0.13518129740053308, 0.0313477341283922, 0.2880748288194013, 0.711835234241873, 0.00008993693872564, 0, 0, 0.8251046025104602];

/** CIE Lab, measured under D50 as in CSS and print, to linear sRGB. */
export function labToLinear(l: number, a: number, b: number): Triple {
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const [epsilon, kappa] = [216 / 24389, 24389 / 27];
  const curve = (f: number) => (f ** 3 > epsilon ? f ** 3 : (116 * f - 16) / kappa);
  const y = l > kappa * epsilon ? fy ** 3 : l / kappa;
  return times(XYZ_TO_RGB, times(D50_TO_D65, [curve(fx) * 0.9642956764295677, y, curve(fz) * 0.8251046025104602]));
}

/** Linear light to hex. What sRGB cannot show loses chroma, not its hue, and is called toned down when it was off by more than two steps of 255. */
export function fit(linear: Triple): { hex: string; toned: boolean } {
  return { hex: rgbToHex(oklchToRgb(oklabToOklch(linearToOklab(linear)))), toned: linear.some((value) => Math.abs(linearToSrgb(value) - 0.5) > 0.5 + 2 / 255) };
}

/** A hex value where the notation stays inside sRGB, linear light where it can ask for more. */
function fromFunction(name: string, parts: string[]): string | Triple | null {
  if (name === "color") {
    const space = parts.shift() ?? "";
    if (parts.length !== 3) return null;
    const values = parts.map((part) => amount(part, 1)) as Triple;
    if (!values.every(Number.isFinite)) return null;
    const curved = (curve: (value: number) => number) => values.map((value) => Math.sign(value) * curve(Math.abs(value))) as Triple;
    if (space === "srgb") return curved(srgbToLinear);
    if (space === "srgb-linear") return values;
    if (space === "display-p3") return times(XYZ_TO_RGB, times(P3_TO_XYZ, curved(srgbToLinear)));
    if (space === "a98-rgb") return times(XYZ_TO_RGB, times(A98_TO_XYZ, curved((value) => value ** (563 / 256))));
    if (space === "rec2020") return times(XYZ_TO_RGB, times(REC2020_TO_XYZ, curved((value) => (value < 0.081242858298635 ? value / 4.5 : ((value + 0.09929682680944) / 1.09929682680944) ** (1 / 0.45)))));
    if (space === "prophoto-rgb") return times(XYZ_TO_RGB, times(D50_TO_D65, times(PROPHOTO_TO_XYZ, curved((value) => (value < 1 / 32 ? value / 16 : value ** 1.8)))));
    if (space === "xyz" || space === "xyz-d65") return times(XYZ_TO_RGB, values);
    if (space === "xyz-d50") return times(XYZ_TO_RGB, times(D50_TO_D65, values));
    return null;
  }
  if (parts.length !== 3) return null;
  const [one, two, three] = parts;
  const hue = (h: number, x: number, y: number, make: () => string | Triple) => ([h, x, y].every(Number.isFinite) ? make() : null);
  if (name === "rgb" || name === "rgba") {
    const values = parts.map((part) => amount(part, 255));
    return values.every(Number.isFinite) ? rgbToHex({ r: values[0], g: values[1], b: values[2] }) : null;
  }
  if (name === "hsl" || name === "hsla") {
    const [h, s, l] = [angle(one), amount(two, 100), amount(three, 100)];
    return hue(h, s, l, () => rgbToHex(hslToRgb({ h, s, l })));
  }
  if (name === "hwb") {
    const [h, w, b] = [angle(one), amount(two, 100) / 100, amount(three, 100) / 100];
    return hue(h, w, b, () => {
      const white = clamp(w, 0, 1);
      const black = clamp(b, 0, 1);
      if (white + black >= 1) {
        const grey = (white / (white + black)) * 255;
        return rgbToHex({ r: grey, g: grey, b: grey });
      }
      const pure = hslToRgb({ h, s: 100, l: 50 });
      const mixed = (channel: number) => channel * (1 - white - black) + white * 255;
      return rgbToHex({ r: mixed(pure.r), g: mixed(pure.g), b: mixed(pure.b) });
    });
  }
  if (name === "lab") {
    const values = [clamp(amount(one, 100), 0, 100), amount(two, 125), amount(three, 125)] as Triple;
    return values.every(Number.isFinite) ? labToLinear(...values) : null;
  }
  if (name === "lch") {
    const [l, c, h] = [clamp(amount(one, 100), 0, 100), Math.max(0, amount(two, 150)), (angle(three) * Math.PI) / 180];
    return hue(h, l, c, () => labToLinear(l, c * Math.cos(h), c * Math.sin(h)));
  }
  if (name === "oklab") {
    const values = [clamp(amount(one, 1), 0, 1), amount(two, 0.4), amount(three, 0.4)] as Triple;
    return values.every(Number.isFinite) ? oklabToLinear({ l: values[0], a: values[1], b: values[2] }) : null;
  }
  if (name === "oklch") {
    const [l, c, h] = [clamp(amount(one, 1), 0, 1), Math.max(0, amount(two, 0.4)), angle(three)];
    return hue(h, l, c, () => oklabToLinear(oklchToOklab({ l, c, h })));
  }
  return null;
}

/** Reads one CSS colour: hex with or without #, a name, rgb, hsl, hwb, lab, lch, oklab, oklch or color(). */
export function readColor(input: string): ReadColor | null {
  const text = input.trim().toLowerCase().replace(/;$/, "").trim();
  const plain = normalizeHex(text);
  if (plain) return { hex: plain, alpha: 1, toned: false };
  const see = /^#?([0-9a-f]{3}[0-9a-f]|[0-9a-f]{6}[0-9a-f]{2})$/.exec(text)?.[1];
  if (see) {
    const short = see.length === 4;
    return { hex: normalizeHex(see.slice(0, short ? 3 : 6)) as string, alpha: Number.parseInt(short ? see[3] + see[3] : see.slice(6), 16) / 255, toned: false };
  }
  const named = CSS_NAMES.get(text);
  if (named) return { hex: named, alpha: 1, toned: false };
  const call = /^([a-z]+)\(([^()]*)\)$/.exec(text);
  if (!call) return null;
  const [body, after] = call[2].split("/");
  const parts = body.split(/[\s,]+/).filter(Boolean);
  // The old way of writing puts the transparency fourth, behind a comma.
  const fourth = after ?? (call[1] !== "color" && parts.length === 4 && body.includes(",") ? parts.pop() : undefined);
  const alpha = fourth === undefined ? 1 : amount(fourth.trim(), 1);
  if (!Number.isFinite(alpha)) return null;
  const value = fromFunction(call[1], parts);
  if (!value) return null;
  return { ...(typeof value === "string" ? { hex: value, toned: false } : fit(value)), alpha: clamp(alpha, 0, 1) };
}

export const parseColor = (input: string): string | null => readColor(input)?.hex ?? null;

/** What somebody types into the field of one notation. There "255, 128, 0" is enough, without rgb(). */
export function parseAs(input: string, notation: Notation): string | null {
  return parseColor(input) ?? (notation === "hex" ? null : parseColor(`${notation}(${input})`));
}

/** How far a colour of this lightness and hue can go before screens cannot show it. */
export function maxChroma(l: number, h: number): number {
  if (l <= 0 || l >= 1) return 0;
  // Close to black every value is tiny, and so has to be what still counts as nothing.
  const slack = 1e-4 * l ** 3;
  let low = 0;
  let high = 0.4;
  for (let step = 0; step < 18; step++) {
    const c = (low + high) / 2;
    if (oklabToLinear(oklchToOklab({ l, c, h })).every((value) => value >= -slack && value <= 1 + slack)) low = c;
    else high = c;
  }
  return low;
}
