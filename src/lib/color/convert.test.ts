import { describe, expect, it } from "vitest";
import { formatColor, formatHsl, formatOklch, formatRgb, hexToHsl, hexToOklch, mix, normalizeHex, oklchToHex, rgbToHex } from "./convert";
import { parseColor } from "./parse";

/** 512 colours from all over the cube, corners included. */
const cube = Array.from({ length: 512 }, (_, i) => rgbToHex({ r: (i >> 6) * 36.43, g: ((i >> 3) & 7) * 36.43, b: (i & 7) * 36.43 }));

describe("conversion", () => {
  it("knows the primary colours in OKLCH", () => {
    const red = hexToOklch("#ff0000");
    expect(red.l).toBeCloseTo(0.62796, 4);
    expect(red.c).toBeCloseTo(0.25768, 4);
    expect(red.h).toBeCloseTo(29.234, 2);
    const blue = hexToOklch("#0000ff");
    expect(blue.l).toBeCloseTo(0.45201, 4);
    expect(blue.h).toBeCloseTo(264.052, 2);
    expect(hexToOklch("#ffffff").l).toBeCloseTo(1, 5);
  });
  it("comes back from OKLCH unchanged", () => {
    expect(cube.filter((hex) => oklchToHex(hexToOklch(hex)) !== hex)).toEqual([]);
  });
  it("writes colours that read back as the same colour, in every notation", () => {
    for (const write of [formatRgb, formatOklch]) expect(cube.filter((hex) => parseColor(write(hex)) !== hex)).toEqual([]);
    expect(formatRgb("#0f6e74")).toBe("rgb(15 110 116)");
    expect(formatHsl("#0f6e74")).toBe("hsl(183.6 77.1% 25.7%)");
    expect(formatColor("#0f6e74", "hex")).toBe("#0F6E74");
  });
  it("gives greys no hue", () => {
    expect(hexToHsl("#808080")).toMatchObject({ h: 0, s: 0 });
    expect(formatOklch("#808080")).toMatch(/^oklch\(0\.\d+ 0 0\)$/);
  });
  it("brings colours that no screen can show back by their chroma, not by their hue", () => {
    const wild = { l: 0.7, c: 0.4, h: 150 };
    const shown = hexToOklch(oklchToHex(wild));
    expect(shown.c).toBeLessThan(0.3);
    expect(shown.l).toBeCloseTo(wild.l, 1);
    expect(Math.abs(shown.h - wild.h)).toBeLessThan(2);
  });
  it("mixes in the middle", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(hexToOklch(mix("#000000", "#ffffff")).l).toBeCloseTo(0.5, 2);
  });
  it("reads short and long hex values, and nothing else", () => {
    expect(["#ABC", "0f6e74", " #0F6E74 ", "#12", "teal", "#ggg"].map(normalizeHex)).toEqual(["#aabbcc", "#0f6e74", "#0f6e74", null, null, null]);
  });
});
