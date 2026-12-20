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

type Box = { idx: Uint32Array; axis: 0 | 1 | 2; range: number };

/**
 * Extracts `count` dominant colours from an image, entirely on the device:
 * median cut in OKLab to find well separated groups, a few k-means passes to
 * settle them, then the pixel closest to each group's centre becomes a sample
 * point the user can drag.
 */
export function extractPalette(img: PixelData, count: number): Sample[] {
  const total = img.width * img.height;
  const stride = Math.max(1, Math.floor(Math.sqrt(total / 24000)));

  const pos: number[] = [];
  const lab: number[] = [];
  for (let cy = 0, row = 0; cy < img.height; cy += stride, row++) {
    for (let cx = 0, col = 0; cx < img.width; cx += stride, col++) {
      // Each cell is read at a different offset, so a pattern that repeats every few pixels is not always read at the same phase.
      const x = Math.min(img.width - 1, cx + (row % stride));
      const y = Math.min(img.height - 1, cy + (col % stride));
      const o = (y * img.width + x) * 4;
      if (img.data[o + 3] < 128) continue;
      const c = linearToOklab([
        srgbToLinear(img.data[o] / 255),
        srgbToLinear(img.data[o + 1] / 255),
        srgbToLinear(img.data[o + 2] / 255),
      ]);
      pos.push(x, y);
      lab.push(c.l, c.a, c.b);
    }
  }
  const n = lab.length / 3;
  if (n === 0) return [];

  // Chroma axes are weighted up so hue differences win over small lightness steps.
  const weight = [1, 1.6, 1.6];
  const measure = (idx: Uint32Array): Box => {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < idx.length; i++) {
      const o = idx[i] * 3;
      for (let k = 0; k < 3; k++) {
        const v = lab[o + k];
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
    let axis: 0 | 1 | 2 = 0;
    let range = -1;
    for (let k = 0; k < 3; k++) {
      const r = (max[k] - min[k]) * weight[k];
      if (r > range) {
        range = r;
        axis = k as 0 | 1 | 2;
      }
    }
    return { idx, axis, range };
  };

  const all = new Uint32Array(n);
  for (let i = 0; i < n; i++) all[i] = i;
  const boxes: Box[] = [measure(all)];
  while (boxes.length < count) {
    let best = -1;
    let bestScore = 0;
    boxes.forEach((b, i) => {
      if (b.idx.length < 2 || b.range <= 1e-4) return;
      const score = b.range * Math.sqrt(b.idx.length);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) break;
    const box = boxes[best];
    const sorted = Array.from(box.idx).sort((a, b) => lab[a * 3 + box.axis] - lab[b * 3 + box.axis]);
    let mid = sorted.length >> 1;
    // Never cut through a run of equal values: both halves would then hold the same colour.
    const at = (i: number) => lab[sorted[i] * 3 + box.axis];
    if (at(mid - 1) === at(mid)) {
      let lo = mid;
      while (lo > 0 && at(lo - 1) === at(mid)) lo--;
      let hi = mid;
      while (hi < sorted.length && at(hi) === at(mid)) hi++;
      mid = lo === 0 ? hi : hi === sorted.length ? lo : mid - lo <= hi - mid ? lo : hi;
    }
    boxes.splice(best, 1, measure(Uint32Array.from(sorted.slice(0, mid))), measure(Uint32Array.from(sorted.slice(mid))));
  }

  let centers = boxes.map((b) => {
    const c = [0, 0, 0];
    for (let i = 0; i < b.idx.length; i++) {
      const o = b.idx[i] * 3;
      c[0] += lab[o];
      c[1] += lab[o + 1];
      c[2] += lab[o + 2];
    }
    return c.map((v) => v / b.idx.length);
  });

  const nearest = (o: number) => {
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < centers.length; k++) {
      const c = centers[k];
      const d = (lab[o] - c[0]) ** 2 + (lab[o + 1] - c[1]) ** 2 + (lab[o + 2] - c[2]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  };

  const counts = new Array<number>(centers.length).fill(0);
  // Spatial centre of each group, used to break ties between equally good pixels.
  let spatial = centers.map(() => [0, 0]);
  for (let pass = 0; pass < 5; pass++) {
    const sums = centers.map(() => [0, 0, 0]);
    const where = centers.map(() => [0, 0]);
    counts.fill(0);
    for (let i = 0; i < n; i++) {
      const k = nearest(i * 3);
      sums[k][0] += lab[i * 3];
      sums[k][1] += lab[i * 3 + 1];
      sums[k][2] += lab[i * 3 + 2];
      where[k][0] += pos[i * 2];
      where[k][1] += pos[i * 2 + 1];
      counts[k]++;
    }
    centers = centers.map((c, k) => (counts[k] ? sums[k].map((v) => v / counts[k]) : c));
    spatial = where.map((w, k) => (counts[k] ? [w[0] / counts[k], w[1] / counts[k]] : [img.width / 2, img.height / 2]));
  }

  // The pixel closest in colour to each centre gives the sample point its position.
  // A tiny spatial term prefers pixels in the middle of an area over ones on its edge.
  const diag = img.width * img.width + img.height * img.height;
  const repr = centers.map(() => ({ i: 0, d: Infinity }));
  for (let i = 0; i < n; i++) {
    const o = i * 3;
    for (let k = 0; k < centers.length; k++) {
      const c = centers[k];
      const dx = pos[i * 2] - spatial[k][0];
      const dy = pos[i * 2 + 1] - spatial[k][1];
      const d =
        (lab[o] - c[0]) ** 2 + (lab[o + 1] - c[1]) ** 2 + (lab[o + 2] - c[2]) ** 2 + (1e-5 * (dx * dx + dy * dy)) / diag;
      if (d < repr[k].d) repr[k] = { i, d };
    }
  }

  return centers
    .map((_, k) => ({ k, weight: counts[k] }))
    .filter((c) => c.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map(({ k }) => {
      const x = pos[repr[k].i * 2] / Math.max(1, img.width - 1);
      const y = pos[repr[k].i * 2 + 1] / Math.max(1, img.height - 1);
      return { x, y, hex: samplePixel(img, x, y, 0) ?? "#ffffff" };
    });
}
