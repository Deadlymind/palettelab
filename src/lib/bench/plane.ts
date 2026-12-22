import { linearToRgb, oklabToLinear } from "@/lib/color/convert";
import { maxChroma } from "@/lib/color/parse";

/** The most chroma that any lightness of this hue can have. */
export const widest = (hue: number): number => Math.max(...Array.from({ length: 60 }, (_, i) => maxChroma((i + 1) / 61, hue)));

/** All colours of one hue as pixels: chroma to the right up to `most`, lightness upwards. Beyond what a screen can show it stays empty. */
export function paintPlane(pixels: { data: Uint8ClampedArray; width: number; height: number }, hue: number, most: number): void {
  const { data, width, height } = pixels;
  const [a, b] = [Math.cos((hue * Math.PI) / 180), Math.sin((hue * Math.PI) / 180)];
  data.fill(0);
  for (let y = 0; y < height; y++) {
    const l = 1 - y / (height - 1);
    const end = (maxChroma(l, hue) / most) * (width - 1);
    for (let x = 0; x < Math.min(width, end + 1); x++) {
      const c = (Math.min(x, end) / (width - 1)) * most;
      const rgb = linearToRgb(oklabToLinear({ l, a: c * a, b: c * b }));
      // The last pixel of a row is only covered in part, so that the edge is smooth.
      data.set([Math.round(rgb.r), Math.round(rgb.g), Math.round(rgb.b), Math.round(255 * Math.min(1, end - x + 1))], (y * width + x) * 4);
    }
  }
}
