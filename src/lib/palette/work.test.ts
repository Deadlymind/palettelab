import { describe, expect, it } from "vitest";
import { deltaE, mix } from "@/lib/color/convert";
import { seededRng } from "@/lib/color/harmony";
import { colorsOf, insert, move, recolor, regenerate, remove, workOf } from "./work";

const base = workOf(["#0f6e74", "#ffe9f0", "#3d1145"], "Mine");

describe("work on a palette", () => {
  it("puts a blend between two colours", () => {
    const next = insert(base, 1, "random");
    expect(colorsOf(next)).toEqual(["#0f6e74", mix("#0f6e74", "#ffe9f0"), "#ffe9f0", "#3d1145"]);
    expect(next.swatches[0].id).toBe(base.swatches[0].id);
  });

  it("adds something new where a blend would repeat what is there", () => {
    for (const [work, at] of [[base, 3], [base, 0], [workOf(["#808080", "#828282"]), 1]] as const) {
      const next = insert(work, at, "analogous", seededRng(5));
      expect(next.swatches).toHaveLength(work.swatches.length + 1);
      for (const hex of colorsOf(work)) expect(deltaE(hex, next.swatches[at].hex)).toBeGreaterThan(0.05);
    }
  });

  it("stays between two and ten colours", () => {
    let work = base;
    for (let i = 0; i < 20; i++) work = insert(work, work.swatches.length, "random", seededRng(i));
    expect(work.swatches).toHaveLength(10);
    for (const { id } of work.swatches) work = remove(work, id);
    expect(work.swatches).toHaveLength(2);
  });

  it("moves a colour, and leaves everything as it is when there is nowhere to go", () => {
    expect(colorsOf(move(base, 0, 2))).toEqual(["#ffe9f0", "#3d1145", "#0f6e74"]);
    expect(move(base, 1, 1)).toBe(base);
    expect(move(base, 0, 3)).toBe(base);
    expect(recolor(base, base.swatches[0].id, "#0f6e74")).toBe(base);
    expect(recolor(base, "nobody", "#000000")).toBe(base);
  });

  it("keeps the name only while a colour is kept", () => {
    expect(regenerate(base, new Set(), "random").title).toBe("");
    expect(regenerate(base, new Set([base.swatches[1].id]), "random").title).toBe("Mine");
  });
});
