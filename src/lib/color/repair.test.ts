import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { deltaE, hexToOklab, hexToOklch, rgbToHex } from "./convert";
import { bestPossible, lostWith, passing, repair, repairPair, weakPair } from "./repair";

/** How far a colour strays from the hue of another one: the part of its tint that points elsewhere. */
function strays(hex: string, from: string): number {
  const { a, b } = hexToOklab(hex);
  const { c, h } = hexToOklch(from);
  const own = Math.hypot(a, b);
  if (c < 0.002) return own;
  const turn = Math.abs(((hexToOklch(hex).h - h + 540) % 360) - 180);
  return own * Math.sin((Math.min(90, turn) * Math.PI) / 180);
}

/** The same question answered the slow way: every colour of the screen near the hue, one after another. */
function bySearch(hex: string, ground: string, target: number, step: number): number {
  const { h, c } = hexToOklch(hex);
  let best = Number.POSITIVE_INFINITY;
  for (let r = 0; r < 256; r += step)
    for (let g = 0; g < 256; g += step)
      for (let b = 0; b < 256; b += step) {
        const candidate = rgbToHex({ r, g, b });
        const distance = deltaE(hex, candidate);
        if (distance >= best) continue;
        const own = hexToOklch(candidate);
        const turn = Math.abs(((own.h - h + 540) % 360) - 180);
        // The same hue, or so little chroma that the hue no longer shows.
        if (c > 0.02 && own.c * Math.sin((Math.min(90, turn) * Math.PI) / 180) > 0.004) continue;
        if (c < 0.002 && own.c > 0.002) continue;
        if (contrastRatio(candidate, ground) >= target) best = distance;
      }
  return best;
}

describe("repair", () => {
  it("leaves a pair alone that already passes", () => {
    expect(repair("#000000", ["#ffffff"], 4.5)).toEqual({ hex: "#000000", ratio: 21, distance: 0, way: "none" });
  });

  it("reaches the target with the colour that is written into the file", () => {
    const grounds = ["#ffffff", "#ffd34d", "#e8607f", "#0f6e74", "#3d1145", "#777777", "#000000"];
    const texts = ["#e8607f", "#0f6e74", "#ffe9f0", "#3f51b5", "#00ff00", "#888888", "#ffffff"];
    for (const ground of grounds)
      for (const text of texts)
        for (const target of [3, 4.5, 7]) {
          const result = repair(text, [ground], target);
          if (!result) {
            expect(bestPossible(ground)).toBeLessThan(target);
            continue;
          }
          expect(contrastRatio(result.hex, ground)).toBeGreaterThanOrEqual(target);
          expect(result.ratio).toBeCloseTo(contrastRatio(result.hex, ground), 9);
        }
  });

  it("is as close as a search through all colours of that hue", () => {
    for (const [text, ground, target] of [
      ["#e8607f", "#ffe9f0", 4.5],
      ["#ffd34d", "#ffffff", 3],
      ["#0f6e74", "#3d1145", 4.5],
      ["#5b8def", "#ffffff", 4.5],
      ["#999999", "#ffffff", 4.5],
    ] as const) {
      const mine = repair(text, [ground], target);
      const searched = bySearch(text, ground, target, 3);
      // The search may stray a little further from the hue, and gain as much.
      expect(mine?.distance ?? 9, `${text} on ${ground}`).toBeLessThanOrEqual(searched + 0.004);
    }
  });

  it("keeps a grey a grey, and takes the nearest one that passes", () => {
    // By hand, with the formula of WCAG 2: on white, #767676 has 4.54 and the next lighter grey 4.48.
    for (const [text, ground, target, nearest] of [
      ["#999999", "#ffffff", 4.5, "#767676"],
      ["#ffffff", "#ffffff", 4.5, "#767676"],
      ["#ffffff", "#ffffff", 7, "#595959"],
      ["#e0e0e0", "#ffffff", 3, "#949494"],
      ["#333333", "#000000", 4.5, "#757575"],
      ["#777777", "#777777", 4.5, "#060606"],
      ["#ffffff", "#ffd34d", 4.5, "#5e5e5e"],
      ["#a1a1a1", "#d5d5d5", 4.5, "#5c5c5c"],
    ] as const)
      expect(repair(text, [ground], target)?.hex, `${text} on ${ground}, ${target}`).toBe(nearest);
  });

  it("does not give a pale colour another tint", () => {
    // The greys of style sheets carry a little blue or brown. A repair turned the brown ones red and green.
    for (const text of ["#a8a29e", "#e7e5e4", "#1c1917", "#94a3b8", "#6b7280", "#e4e4e7", "#f6f1e7"])
      for (const ground of ["#ffffff", "#e8607f", "#ffd34d", "#57534e", "#2563eb"]) {
        const result = repair(text, [ground], 4.5);
        if (result && result.hex !== text) expect(strays(result.hex, text), `${text} on ${ground} is ${result.hex}`).toBeLessThan(0.0025);
      }
  });

  it("keeps the hue, as far as whole steps of 1/255 allow", () => {
    for (const hex of ["#e8607f", "#ffd34d", "#5b8def", "#2a9d8f"]) {
      const result = repair(hex, ["#ffffff"], 7);
      const before = hexToOklch(hex).h;
      const after = hexToOklch(result?.hex ?? "#000000").h;
      expect(Math.abs(((after - before + 540) % 360) - 180), hex).toBeLessThan(4);
    }
  });

  it("satisfies several grounds at once", () => {
    const result = repair("#e8607f", ["#ffffff", "#f3e9ef"], 4.5);
    expect(contrastRatio(result?.hex ?? "", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(result?.hex ?? "", "#f3e9ef")).toBeGreaterThanOrEqual(4.5);
  });

  it("says so when no colour can pass", () => {
    // Middle grey reaches 4.6 with black and 4.5 with white, never 7.
    expect(repair("#ff0000", ["#777777"], 7)).toBeNull();
    // Nothing is readable on black and on white at the same time at 7:1.
    expect(repair("#ff0000", ["#000000", "#ffffff"], 7)).toBeNull();
  });

  it("offers the smaller change first", () => {
    const fixes = repairPair(["#ffd34d", "#e8607f"], 0, 1, 4.5);
    expect(fixes).toHaveLength(2);
    expect(fixes[0].repair.distance).toBeLessThanOrEqual(fixes[1].repair.distance);
    for (const fix of fixes) {
      const other = fix.change === "text" ? "#e8607f" : "#ffd34d";
      expect(contrastRatio(fix.repair.hex, other)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("what a repair costs", () => {
  // Black passes with white (21) and with #777777 (4.68).
  const colors = ["#000000", "#ffffff", "#777777"];
  it("names the colours that can be read with the old colour only", () => {
    expect(lostWith(colors, 0, "#333333", 4.5)).toEqual(["#777777"]);
    expect(lostWith(colors, 0, "#999999", 4.5)).toEqual(["#ffffff", "#777777"]);
  });
  it("is nothing when every pair still passes, or never did", () => {
    expect(lostWith(colors, 0, "#000000", 4.5)).toEqual([]);
    expect(lostWith(colors, 1, "#fafafa", 4.5)).toEqual([]);
  });
});

describe("pairs of a palette", () => {
  it("counts each pair once", () => {
    expect(passing(["#000000", "#ffffff", "#777777"], 4.5)).toEqual({ pass: 2, all: 3 });
    expect(passing(["#000000", "#ffffff", "#777777"], 21)).toEqual({ pass: 1, all: 3 });
  });
  it("shows the pair that is clearly weak but within reach", () => {
    // White on #777777 misses by a hair (4.48), #888888 on #777777 is hopeless (1.26), white on #999999 has 2.85.
    expect(weakPair(["#ffffff", "#777777", "#999999"], 4.5)).toEqual([0, 2]);
    expect(weakPair(["#ffffff", "#000000"], 4.5)).toBeNull();
    expect(weakPair(["#ffffff"], 4.5)).toBeNull();
  });
  it("prefers a pair whose repair leaves more readable pairs than before", () => {
    // The palette everybody sees first: 4 of its 10 pairs pass. The repair of #0f6e74 on #3d1145 (2.57) wins
    // that pair and loses the one with #ffe9f0. The one of #ffd34d on #e8607f (2.29) wins two and loses one.
    const colors = ["#0f6e74", "#ffe9f0", "#3d1145", "#ffd34d", "#e8607f"];
    const pair = weakPair(colors, 4.5) as [number, number];
    expect(pair).toEqual([3, 4]);
    const [fix] = repairPair(colors, ...pair, 4.5);
    expect(passing(colors, 4.5).pass).toBe(4);
    expect(passing(colors.map((hex, at) => (at === fix.index ? fix.repair.hex : hex)), 4.5).pass).toBe(5);
  });
  it("still names a pair when no repair helps", () => {
    expect(weakPair(["#777777", "#787878"], 21)).toEqual([0, 1]);
  });
});
