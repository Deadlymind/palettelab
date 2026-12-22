import { linearToOklab, rgbToHex, srgbToLinear } from "./convert";

/** A sampled colour and where it was taken from, with x/y in 0–1 image coordinates. */
export type Sample = { x: number; y: number; hex: string };

/** Structural subset of ImageData, so the functions can be tested without a DOM. */
export type PixelData = { data: Uint8ClampedArray | Uint8Array | number[]; width: number; height: number };

/** Average colour of a small neighbourhood around a point, ignoring transparent pixels. */
export function samplePixel(img: PixelData, x: number, y: number, radius = 1): string | null {
  const cx = Math.min(img.width - 1, Math.max(0, Math.round(x * (img.width - 1))));
  const cy = Math.min(img.height - 1, Math.max(0, Math.round(y * (img.height - 1))));
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const px = cx + dx;
      const py = cy + dy;
      if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue;
      const o = (py * img.width + px) * 4;
      if (img.data[o + 3] < 128) continue;
      r += img.data[o];
      g += img.data[o + 1];
      b += img.data[o + 2];
      n++;
    }
  }
  // Nothing but transparent pixels here: there is no colour to report.
  if (n === 0) return null;
  return rgbToHex({ r: r / n, g: g / n, b: b / n });
}

type Triple = [number, number, number];
/** Pixels of nearly the same colour, taken together: how many there are, and the sums of what they say. */
type Drop = { count: number; at: Triple; rgb: Triple; where: [number, number] };
/** Drops that make up one colour of the picture. The values are means. */
type Group = Drop & { drops: number[] };
type Read = { places: number[]; tones: number[]; dropOf: number[]; drops: Drop[] };

/** Chroma counts for more than lightness: a red dot on grey stands out, a darker grey hardly does. */
const CHROMA = 1.6;
/** Closer than this in OKLab, two colours look like one. */
const ALIKE = 0.02;

/** Reads about 24 000 pixels or more, evenly spread, and gathers those that are the same but for `rough` bits in each channel. */
function read(img: PixelData, rough = 3): Read {
  const stride = Math.max(1, Math.floor(Math.sqrt((img.width * img.height) / 24000)));
  const result: Read = { places: [], tones: [], dropOf: [], drops: [] };
  const known = new Map<number, number>();
  for (let cy = 0, row = 0; cy < img.height; cy += stride, row++) {
    for (let cx = 0, col = 0; cx < img.width; cx += stride, col++) {
      // Each cell is read at a different offset, so a pattern that repeats every few pixels is not always read at the same phase.
      const x = Math.min(img.width - 1, cx + (row % stride));
      const y = Math.min(img.height - 1, cy + (col % stride));
      const o = (y * img.width + x) * 4;
      if (img.data[o + 3] < 128) continue;
      const [r, g, b] = [img.data[o], img.data[o + 1], img.data[o + 2]];
      const lab = linearToOklab([srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255)]);
      const at: Triple = [lab.l, lab.a * CHROMA, lab.b * CHROMA];
      const key = ((r >> rough) << 16) | ((g >> rough) << 8) | (b >> rough);
      let index = known.get(key);
      if (index === undefined) {
        index = result.drops.length;
        known.set(key, index);
        result.drops.push({ count: 0, at: [0, 0, 0], rgb: [0, 0, 0], where: [0, 0] });
      }
      const drop = result.drops[index];
      drop.count += 1;
      for (let k = 0; k < 3; k++) {
        drop.at[k] += at[k];
        drop.rgb[k] += [r, g, b][k];
      }
      drop.where[0] += x;
      drop.where[1] += y;
      result.places.push(x, y);
      result.tones.push(...at);
      result.dropOf.push(index);
    }
  }
  // A picture full of everything has so many drops that sorting them takes seconds on a phone.
  return result.drops.length > 6000 && rough < 4 ? read(img, 4) : result;
}

/** One group out of many drops or groups. */
function together(parts: readonly (Drop & { drops?: number[] })[], drops: number[]): Group {
  const count = parts.reduce((sum, part) => sum + part.count, 0);
  const mean = (get: (part: Drop) => number) => parts.reduce((sum, part) => sum + get(part), 0) / count;
  return {
    count,
    at: [mean(({ at }) => at[0]), mean(({ at }) => at[1]), mean(({ at }) => at[2])],
    rgb: [mean(({ rgb }) => rgb[0]), mean(({ rgb }) => rgb[1]), mean(({ rgb }) => rgb[2])],
    where: [mean(({ where }) => where[0]), mean(({ where }) => where[1])],
    drops,
  };
}

const square = (one: Triple, other: Triple): number => (one[0] - other[0]) ** 2 + (one[1] - other[1]) ** 2 + (one[2] - other[2]) ** 2;

/** Where to cut a set of drops in two so that both halves are as even as they can be, and how much that gains. */
function cut(drops: readonly Drop[], set: readonly number[]): { gain: number; halves: [number[], number[]] } {
  let best = { gain: 0, order: [...set], place: 0 };
  const all = together(set.map((index) => drops[index]), []);
  for (let axis = 0; axis < 3; axis++) {
    const order = [...set].sort((a, b) => drops[a].at[axis] / drops[a].count - drops[b].at[axis] / drops[b].count);
    const left = [0, 0, 0];
    let count = 0;
    for (let place = 1; place < order.length; place++) {
      const drop = drops[order[place - 1]];
      count += drop.count;
      // How far apart the means of the two halves are, weighed by how much stands on either side.
      let gain = 0;
      for (let k = 0; k < 3; k++) {
        left[k] += drop.at[k];
        gain += (left[k] / count - all.at[k]) ** 2;
      }
      gain *= (count * all.count) / (all.count - count);
      if (gain > best.gain) best = { gain, order, place };
    }
  }
  return { gain: best.gain, halves: [best.order.slice(0, best.place), best.order.slice(best.place)] };
}

/** Sorts all drops into at most `count` groups: the best cut again and again, then a few rounds of k-means to settle them. */
function gather(drops: readonly Drop[], count: number): Group[] {
  let sets = [drops.map((_, index) => index)].map((set) => ({ set, ...cut(drops, set) }));
  while (sets.length < count) {
    const next = sets.reduce((a, b) => (b.gain > a.gain ? b : a));
    if (next.gain < 1e-7) break;
    sets = sets.flatMap((one) => (one === next ? one.halves.map((set) => ({ set, ...cut(drops, set) })) : [one]));
  }
  const group = (set: number[]) => together(set.map((index) => drops[index]), set);
  let groups = sets.map(({ set }) => group(set));
  for (let round = 0; round < 6; round++) {
    const members = groups.map((): number[] => []);
    drops.forEach((drop, index) => {
      const at: Triple = [drop.at[0] / drop.count, drop.at[1] / drop.count, drop.at[2] / drop.count];
      let nearest = 0;
      for (let k = 1; k < groups.length; k++) if (square(at, groups[k].at) < square(at, groups[nearest].at)) nearest = k;
      members[nearest].push(index);
    });
    groups = members.filter((set) => set.length > 0).map(group);
  }
  return groups.sort((a, b) => b.count - a.count);
}

const difference = (one: Group, other: Group): number => Math.hypot(one.at[0] - other.at[0], (one.at[1] - other.at[1]) / CHROMA, (one.at[2] - other.at[2]) / CHROMA);

/** Whether a colour is what comes out when two others are mixed, as it happens where two areas meet. */
function isMix({ rgb }: Group, one: Group, other: Group): boolean {
  const way = other.rgb.map((value, k) => value - one.rgb[k]);
  const long = way.reduce((sum, value) => sum + value * value, 0);
  const along = way.reduce((sum, value, k) => sum + value * (rgb[k] - one.rgb[k]), 0) / (long || 1);
  return along > 0.04 && along < 0.96 && Math.hypot(...way.map((value, k) => one.rgb[k] + value * along - rgb[k])) < 14;
}

/** The share of a group's pixels that stand among their like, rather than on an edge. */
function calm(img: PixelData, { places, dropOf }: Read, group: Group): number {
  const mine = new Set(group.drops);
  let all = 0;
  let quiet = 0;
  dropOf.forEach((drop, i) => {
    if (!mine.has(drop)) return;
    all += 1;
    const [x, y] = [places[i * 2], places[i * 2 + 1]];
    const o = (y * img.width + x) * 4;
    const same = (dx: number, dy: number) => {
      if (x + dx < 0 || y + dy < 0 || x + dx >= img.width || y + dy >= img.height) return true;
      const p = o + (dy * img.width + dx) * 4;
      return [0, 1, 2].every((k) => Math.abs(img.data[p + k] - img.data[o + k]) < 15);
    };
    if (same(1, 0) && same(-1, 0) && same(0, 1) && same(0, -1)) quiet += 1;
  });
  return quiet / all;
}

/** Takes near doubles together, and leaves out what only exists because the edges of a picture are smooth. */
function clean(img: PixelData, seen: Read, groups: readonly Group[]): Group[] {
  const merged: Group[] = [];
  for (const group of groups) {
    const twin = merged.findIndex((other) => difference(group, other) < ALIKE);
    if (twin < 0) merged.push(group);
    else {
      const parts = [merged[twin], group].map((part) => ({ ...part, at: part.at.map((value) => value * part.count) as Triple, rgb: part.rgb.map((value) => value * part.count) as Triple, where: part.where.map((value) => value * part.count) as [number, number] }));
      merged[twin] = together(parts, parts.flatMap(({ drops }) => drops));
    }
  }
  merged.sort((a, b) => b.count - a.count);
  const all = seen.dropOf.length;
  return merged.filter((group, index) => {
    if (group.count > all * 0.06) return true;
    const heavier = merged.slice(0, index);
    if (!heavier.some((one, i) => heavier.slice(i + 1).some((other) => isMix(group, one, other)))) return true;
    return calm(img, seen, group) > 0.1;
  });
}

/**
 * The main colours of a picture, the most frequent first, worked out entirely on the device. Each comes
 * with a point where it is found, which the user can drag. Fewer than `count` when the picture has no more.
 */
export function extractPalette(img: PixelData, count: number): Sample[] {
  const seen = read(img);
  if (!seen.dropOf.length) return [];
  let found: Group[] = [];
  // Whatever is cleaned away makes room for another colour, so the next round looks for a few more.
  for (let round = 0, wanted = count; round < 4 && found.length < count; round++) {
    found = clean(img, seen, gather(seen.drops, wanted));
    wanted += 2 * (count - found.length);
  }

  // The pixel closest in colour gives the point its place. Between equals, the one in the middle of the area.
  const { places, tones } = seen;
  const size = img.width * img.width + img.height * img.height;
  return found.slice(0, count).map(({ at, where }) => {
    let best = 0;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i * 2 < places.length; i++) {
      const far = ((places[i * 2] - where[0]) ** 2 + (places[i * 2 + 1] - where[1]) ** 2) / size;
      const d = (tones[i * 3] - at[0]) ** 2 + (tones[i * 3 + 1] - at[1]) ** 2 + (tones[i * 3 + 2] - at[2]) ** 2 + 1e-5 * far;
      if (d < least) [best, least] = [i, d];
    }
    const [x, y] = [places[best * 2] / Math.max(1, img.width - 1), places[best * 2 + 1] / Math.max(1, img.height - 1)];
    return { x, y, hex: samplePixel(img, x, y, 0) ?? "#ffffff" };
  });
}
