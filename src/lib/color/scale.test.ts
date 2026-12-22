import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { hexToOklch } from "./convert";
import { generateScale, SCALE_STEPS } from "./scale";

const bases = ["#0f6e74", "#ffd34d", "#ffffff", "#000000", "#808080", "#3d1145", "#fff8f0", "#0a0a12"];

describe("scale", () => {
  it("has eleven steps, and the colour itself is exactly one of them", () => {
    for (const base of bases) {
      const scale = generateScale(base);
      expect(scale.map(({ step }) => step)).toEqual([...SCALE_STEPS]);
      expect(scale.filter(({ isBase }) => isBase).map(({ hex }) => hex)).toEqual([base]);
    }
  });
  it("gets darker with every step, also from white and from black", () => {
    for (const base of bases) {
      const light = generateScale(base).map(({ hex }) => hexToOklch(hex).l);
      for (let i = 1; i < light.length; i++) expect(light[i], `${base}, step ${i}`).toBeLessThanOrEqual(light[i - 1] + 1e-6);
    }
  });
  it("keeps the hue", () => {
    const { h } = hexToOklch("#0f6e74");
    for (const { hex, step } of generateScale("#0f6e74")) if (hexToOklch(hex).c > 0.02) expect(Math.abs(hexToOklch(hex).h - h), String(step)).toBeLessThan(6);
  });
  it("has steps to write with at its end", () => {
    const steps = Object.fromEntries(generateScale("#0f6e74").map(({ step, hex }) => [step, hex]));
    expect(contrastRatio(steps[700], "#ffffff")).toBeGreaterThan(4.5);
    expect(contrastRatio(steps[950], steps[50])).toBeGreaterThan(7);
  });
});
