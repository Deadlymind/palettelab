import { describe, expect, it } from "vitest";
import { contrastRatio, formatRatio, readableOn, wcag, wcagLevel } from "./contrast";

describe("contrast", () => {
  it("agrees with the values of the WCAG", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
    expect(contrastRatio("#3d1145", "#3d1145")).toBe(1);
    // The two greys around the limit that everybody quotes.
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
    expect(contrastRatio("#ff0000", "#ffffff")).toBeCloseTo(4, 2);
    expect(contrastRatio("#ffffff", "#0000ff")).toBeCloseTo(8.59, 2);
  });
  it("gives every level from its limit on", () => {
    expect([2.999, 3, 4.499, 4.5, 6.999, 7].map(wcagLevel)).toEqual(["Fail", "AA Large", "AA Large", "AA", "AA", "AAA"]);
    expect(wcag("#777777", "#ffffff")).toMatchObject({ aaNormal: false, aaLarge: true, aaaLarge: false, ui: true });
  });
  it("never rounds a ratio up over a limit, and writes it like the reader does", () => {
    expect(formatRatio(4.4999)).toBe("4.49");
    expect(formatRatio(21)).toBe("21.00");
    expect(formatRatio(4.5, "de")).toBe("4,50");
    expect(formatRatio(4.5, "ar-EG")).toMatch(/^4\D50$/);
  });
  it("puts black or white on a colour, whichever is read better", () => {
    expect(["#ffffff", "#ffd34d", "#777777", "#757575", "#0f6e74", "#000000"].map(readableOn)).toEqual(["#000000", "#000000", "#000000", "#ffffff", "#ffffff", "#ffffff"]);
  });
});
