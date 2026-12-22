import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { deltaE, hexToOklch } from "./convert";
import { generatePalette, HARMONIES, type HarmonyId, MAX_COLORS, MIN_COLORS, seededRng, type Slot } from "./harmony";

const open = (count: number): Slot[] => Array.from({ length: count }, () => ({ hex: "#000000", locked: false }));
const turn = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const everyRoll = (check: (mode: HarmonyId, count: number, colors: string[]) => void, counts = [MIN_COLORS, 5, MAX_COLORS]) => {
  for (const { id } of HARMONIES) for (const count of counts) for (let seed = 1; seed <= 25; seed++) check(id, count, generatePalette(id, open(count), seededRng(seed)));
};

describe("generatePalette", () => {
  it("returns as many colours as there are places, all of them valid", () => {
    everyRoll((_, count, colors) => {
      expect(colors).toHaveLength(count);
      for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    });
  });

  it("always holds two colours that can be read on each other", () => {
    everyRoll((mode, _, colors) => {
      const best = Math.max(...colors.flatMap((a) => colors.map((b) => contrastRatio(a, b))));
      expect(best, mode).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("spreads the lightness evenly, also in Random", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const light = generatePalette("random", open(5), seededRng(seed)).map((color) => hexToOklch(color).l).sort((a, b) => a - b);
      const steps = light.slice(1).map((l, i) => l - light[i]);
      expect(Math.max(...steps)).toBeLessThan(0.3);
      expect(light[4] - light[0]).toBeGreaterThan(0.5);
    }
  });

  it("does not give the same colour twice", () => {
    everyRoll((mode, count, colors) => {
      for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) expect(deltaE(colors[i], colors[j]), `${mode} ${count}`).toBeGreaterThan(count > 5 ? 0.02 : 0.06);
    });
  });

  it("keeps to the hues of the harmony", () => {
    const allowed: Partial<Record<HarmonyId, number[]>> = { complementary: [0, 180], split: [0, 150, 210], triadic: [0, 120, 240], tetradic: [0, 60, 180, 240], monochrome: [0] };
    for (const [mode, angles] of Object.entries(allowed) as [HarmonyId, number[]][])
      for (let seed = 1; seed <= 25; seed++) {
        const locked: Slot[] = [{ hex: "#c0392b", locked: true }, ...open(4)];
        const base = hexToOklch("#c0392b").h;
        for (const color of generatePalette(mode, locked, seededRng(seed)).slice(1)) {
          const { c, h } = hexToOklch(color);
          // Rounding to whole steps turns the hue of very quiet colours.
          if (c > 0.04) expect(Math.min(...angles.map((angle) => turn(h, base + angle))), `${mode} ${color}`).toBeLessThan(20);
        }
      }
  });

  it("returns locked colours unchanged and builds the lightness around them", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const slots = open(5);
      slots[1] = { hex: "#0b0b2a", locked: true };
      slots[3] = { hex: "#fdf6e3", locked: true };
      const colors = generatePalette("analogous", slots, seededRng(seed));
      expect(colors[1]).toBe("#0b0b2a");
      expect(colors[3]).toBe("#fdf6e3");
      // The dark and the light end are taken, so the others fill the middle.
      for (const place of [0, 2, 4]) {
        expect(hexToOklch(colors[place]).l).toBeGreaterThan(0.33);
        expect(hexToOklch(colors[place]).l).toBeLessThan(0.86);
      }
    }
  });

  it("changes nothing when everything is locked", () => {
    const slots = ["#112233", "#445566", "#778899"].map((hex) => ({ hex, locked: true }));
    expect(generatePalette("triadic", slots, seededRng(4))).toEqual(["#112233", "#445566", "#778899"]);
  });

  it("gives the same palette for the same seed", () => {
    expect(generatePalette("random", open(5), seededRng(9))).toEqual(generatePalette("random", open(5), seededRng(9)));
    expect(generatePalette("random", open(5), seededRng(9))).not.toEqual(generatePalette("random", open(5), seededRng(10)));
  });
});
