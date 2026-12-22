import { describe, expect, it } from "vitest";
import { deltaE, hexToRgb } from "./convert";
import { lookAlikes, simulate, VISIONS } from "./cvd";

describe("simulate", () => {
  it("leaves greys, black and white as they are", () => {
    for (const { id } of VISIONS) for (const hex of ["#000000", "#ffffff", "#808080"]) expect(deltaE(simulate(hex, id), hex), `${id} ${hex}`).toBeLessThan(0.012);
  });

  it("agrees with the published matrices", () => {
    // Machado, Oliveira and Fernandes 2009, severity 1.0, worked out by hand for pure red and pure blue.
    // Protanopia, red: linear (0.152286, 0.114503, 0) is sRGB (109, 95, 0).
    expect(hexToRgb(simulate("#ff0000", "protanopia"))).toEqual({ r: 109, g: 95, b: 0 });
    // Deuteranopia, red: linear (0.367322, 0.280085, 0) is sRGB (163, 144, 0).
    expect(hexToRgb(simulate("#ff0000", "deuteranopia"))).toEqual({ r: 163, g: 144, b: 0 });
    // Tritanopia, blue: linear (0, 0.147602, 0.3039) is sRGB (0, 107, 150).
    expect(hexToRgb(simulate("#0000ff", "tritanopia"))).toEqual({ r: 0, g: 107, b: 150 });
  });

  it("keeps only the lightness when there is no colour vision", () => {
    const { r, g, b } = hexToRgb(simulate("#ff0000", "achromatopsia"));
    // Red carries 21.26 % of the light: linear 0.2126 is sRGB 127.
    expect([r, g, b]).toEqual([127, 127, 127]);
  });
});

describe("lookAlikes", () => {
  it("finds red and green for somebody without red or green cones", () => {
    const colors = ["#c8503c", "#7a7a28", "#2040c0"];
    expect(lookAlikes(colors, "deuteranopia")).toContainEqual([0, 1]);
    expect(lookAlikes(colors, "normal")).toEqual([]);
  });
  it("names near doubles too, which nobody can tell apart", () => {
    for (const { id } of VISIONS) expect(lookAlikes(["#336699", "#33669b", "#e9c46a"], id), id).toEqual([[0, 1]]);
  });
  it("does not complain about two shades that are close and stay as close", () => {
    expect(lookAlikes(["#336699", "#3f73a8"], "protanopia")).toEqual([]);
  });
});
