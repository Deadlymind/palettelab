import { describe, expect, it } from "vitest";
import { deltaE, hexToRgb } from "./convert";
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

/** A drawing of 2000 × 1000 as a canvas shows it in small: each pixel is the mean of what lies under it. `shake` is the noise of a JPEG. */
function reduced(at: (x: number, y: number) => string, shake = 0): PixelData {
  let seed = 1;
  const noise = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647 - 0.5) * 2 * shake;
  };
  const [width, height, fine] = [420, 210, 4];
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const sum = [0, 0, 0];
    for (let part = 0; part < fine * fine; part++) {
      const { r, g, b } = hexToRgb(at((((i % width) + ((part % fine) + 0.5) / fine) * 2000) / width, ((Math.floor(i / width) + (Math.floor(part / fine) + 0.5) / fine) * 1000) / height));
      [r, g, b].forEach((value, k) => {
        sum[k] += value / fine ** 2;
      });
    }
    data.set([...sum.map((value) => value + noise()), 255], i * 4);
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
  it("does not take the soft edges of a logo for colours", () => {
    const logo = (x: number, y: number) => (Math.hypot(x - 600, y - 500) < 300 ? "#c81e1e" : x > 1100 && x < 1700 && y > 260 && y < 760 ? "#1e78c8" : "#faf6ee");
    for (const count of [3, 5, 10]) expect(extractPalette(reduced(logo), count).map(({ hex }) => hex), `${count}`).toEqual(["#faf6ee", "#1e78c8", "#c81e1e"]);
  });
  it("finds the same colours in a JPEG of it", () => {
    const logo = (x: number, y: number) => (Math.hypot(x - 600, y - 500) < 300 ? "#c81e1e" : x > 1100 && x < 1700 && y > 260 && y < 760 ? "#1e78c8" : "#faf6ee");
    for (const count of [3, 5, 10]) {
      const found = extractPalette(reduced(logo, 3), count);
      expect(found, `${count}`).toHaveLength(3);
      ["#faf6ee", "#1e78c8", "#c81e1e"].forEach((hex, index) => expect(deltaE(found[index].hex, hex)).toBeLessThan(0.012));
    }
  });
  it("keeps a small area whose colour lies between two others", () => {
    const signal = (x: number, y: number) => (Math.hypot(x - 1400, y - 640) < 60 ? "#e17828" : x < 1000 ? "#c81e1e" : "#fad232");
    expect(extractPalette(reduced(signal), 5).map(({ hex }) => hex).sort()).toEqual(["#c81e1e", "#e17828", "#fad232"]);
  });
  it("gives as many colours as wanted when a picture has them, and all of them differ", () => {
    const sky = reduced((x, y) => `#${[20 + y * 0.2, 24 + y * 0.12, 90 + x * 0.07].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`, 5);
    for (const count of [2, 5, 10]) {
      const found = extractPalette(sky, count).map(({ hex }) => hex);
      expect(found).toHaveLength(count);
      found.forEach((hex, index) => found.slice(index + 1).forEach((other) => expect(deltaE(hex, other), `${hex} ${other}`).toBeGreaterThan(0.02)));
    }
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
