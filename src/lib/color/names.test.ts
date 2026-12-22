import { describe, expect, it } from "vitest";
import { englishColorName, slugify } from "./names";

describe("englishColorName", () => {
  it("gives everyday names to everyday colours", () => {
    const names = { "#ffffff": "White", "#000000": "Black", "#808080": "Grey", "#008080": "Dark Teal", "#00ffff": "Vivid Cyan", "#ffe9f0": "Pale Rose", "#ff0000": "Vivid Red", "#0000ff": "Vivid Blue", "#0f6e74": "Dark Teal", "#8b4513": "Dark Brown", "#f5f0e1": "Cream" };
    for (const [hex, name] of Object.entries(names)) expect(englishColorName(hex), hex).toBe(name);
  });
});

describe("slugify", () => {
  it("makes names that are valid in CSS", () => {
    expect(slugify("Crème brûlée №1")).toBe("creme-brulee-no1");
    expect(slugify("2nd draft", "palette")).toBe("palette-2nd-draft");
    expect(slugify("  --  ", "palette")).toBe("palette");
    expect(slugify("Пляж", "palette")).toBe("palette");
  });
});
