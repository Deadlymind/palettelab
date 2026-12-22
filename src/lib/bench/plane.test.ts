import { describe, expect, it } from "vitest";
import { hexToOklch, rgbToHex } from "@/lib/color/convert";
import { maxChroma } from "@/lib/color/parse";
import { paintPlane, widest } from "./plane";

const [width, height] = [120, 90];
const plane = (hue: number) => {
  const pixels = { data: new Uint8ClampedArray(width * height * 4), width, height };
  const most = widest(hue);
  paintPlane(pixels, hue, most);
  const at = (x: number, y: number) => [...pixels.data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
  return { most, at };
};

describe("the plane of one hue", () => {
  it("shows at every place the colour that a click there takes", () => {
    const { h } = hexToOklch("#0f6e74");
    const { most, at } = plane(h);
    for (const [x, y] of [[10, 20], [30, 45], [5, 80]]) {
      const [r, g, b, alpha] = at(x, y);
      expect(alpha).toBe(255);
      const shown = hexToOklch(rgbToHex({ r, g, b }));
      expect(shown.l).toBeCloseTo(1 - y / (height - 1), 2);
      expect(shown.c).toBeCloseTo((x / (width - 1)) * most, 2);
    }
  });
  it("starts with greys, goes from white down to black, and is empty where there is no colour", () => {
    const { at } = plane(30);
    expect(at(0, 0)).toEqual([255, 255, 255, 255]);
    expect(at(0, height - 1)).toEqual([0, 0, 0, 255]);
    const [r, g, b] = at(0, 45);
    expect([r === g, g === b]).toEqual([true, true]);
    expect(at(width - 1, 3)[3]).toBe(0);
  });
  it("gets narrower towards black for every hue, without a tail of colours that are all black", () => {
    for (let hue = 0; hue < 360; hue += 15) {
      const ends = [0.02, 0.05, 0.1, 0.15, 0.2, 0.25].map((l) => maxChroma(l, hue));
      for (let i = 1; i < ends.length; i++) expect(ends[i], `hue ${hue}`).toBeGreaterThan(ends[i - 1]);
    }
  });
});
