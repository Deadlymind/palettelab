import { describe, expect, it } from "vitest";
import { hexToRgb } from "./convert";
import { extractPalette, type PixelData, samplePixel } from "./quantize";

/** A picture out of a function that says the colour of each place, or null for nothing there. */
function picture(width: number, height: number, at: (x: number, y: number) => string | null): PixelData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const hex = at(x, y);
      if (!hex) continue;
      const { r, g, b } = hexToRgb(hex);
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  return { data, width, height };
}

describe("colours of a picture", () => {
  const flag = picture(90, 60, (x) => (x < 45 ? "#c81e1e" : x < 75 ? "#1e7ac8" : "#f0d232"));

  it("finds flat areas exactly, the largest first", () => {
    expect(extractPalette(flag, 3).map(({ hex }) => hex)).toEqual(["#c81e1e", "#1e7ac8", "#f0d232"]);
  });
  it("puts each point where its colour is", () => {
    for (const { x, y, hex } of extractPalette(flag, 3)) expect(samplePixel(flag, x, y)).toBe(hex);
  });
  it("gives no colour twice when there are fewer than wanted", () => {
    expect(extractPalette(flag, 8)).toHaveLength(3);
    expect(extractPalette(picture(20, 20, () => "#808080"), 5).map(({ hex }) => hex)).toEqual(["#808080"]);
  });
  it("sees a small area of another colour", () => {
    const dot = picture(200, 200, (x, y) => (Math.hypot(x - 150, y - 60) < 14 ? "#e8001c" : x < 100 ? "#e8e4d9" : "#dcd6c6"));
    expect(extractPalette(dot, 3).map(({ hex }) => hex)).toContain("#e8001c");
  });
  it("leaves out what is see-through", () => {
    const sticker = picture(60, 60, (x, y) => (x > 20 && x < 40 && y > 20 && y < 40 ? "#0f6e74" : null));
    expect(extractPalette(sticker, 4).map(({ hex }) => hex)).toEqual(["#0f6e74"]);
    expect(samplePixel(sticker, 0, 0)).toBeNull();
    expect(extractPalette(picture(10, 10, () => null), 4)).toEqual([]);
  });
  it("reads at the edges without falling off", () => {
    expect([samplePixel(flag, 0, 0), samplePixel(flag, 1, 1), samplePixel(flag, 5, -3)]).toEqual(["#c81e1e", "#f0d232", "#f0d232"]);
    expect(extractPalette(picture(1, 1, () => "#123456"), 2).map(({ hex }) => hex)).toEqual(["#123456"]);
  });
});
