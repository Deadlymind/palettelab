import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/color/contrast";
import { generatePalette, seededRng } from "@/lib/color/harmony";
import { DEFAULT_PALETTE } from "@/lib/site";
import { dress, opening, paint } from "./paint";

const FIELDS = ["dark", "loud", "mid", "soft", "light"];
const some = (count: number, seed: number) => generatePalette("random", Array.from({ length: count }, () => ({ hex: "#000000", locked: false })), seededRng(seed));

describe("paint", () => {
  it("gives every colour an ink that can be read on it", () => {
    for (let count = 2; count <= 10; count++)
      for (let seed = 0; seed < 40; seed++) {
        const colors = some(count, seed);
        const values = paint(colors);
        colors.forEach((color, index) => {
          expect(values[`--c${index}`]).toBe(color);
          expect(contrastRatio(values[`--i${index}`], color)).toBeGreaterThanOrEqual(4.5);
        });
        for (const field of FIELDS) expect(contrastRatio(values[`--${field}-ink`], values[`--${field}`])).toBeGreaterThanOrEqual(4.5);
      }
  });

  it("prefers the palette's own colours to black and white", () => {
    const values = paint(DEFAULT_PALETTE);
    for (let index = 0; index < DEFAULT_PALETTE.length; index++) expect(DEFAULT_PALETTE).toContain(values[`--i${index}`]);
    // Two middle tones cannot be read on each other.
    expect(paint(["#7a6a5a", "#8a7a6a"])["--i0"]).toBe("#ffffff");
  });

  it("fills the places beyond the last colour", () => {
    const values = paint(["#000000", "#ffffff"]);
    expect(values["--n"]).toBe("2");
    expect(values["--c9"]).toBe("#ffffff");
    expect(values["--i9"]).toBe("#000000");
  });

  it("makes five fields from the darkest to the lightest colour, and others that stand out from them", () => {
    const values = paint(DEFAULT_PALETTE);
    expect(values["--dark"]).toBe("#3d1145");
    expect(values["--light"]).toBe("#ffe9f0");
    expect(new Set(FIELDS.map((field) => values[`--${field}`])).size).toBe(5);
    for (const field of FIELDS) {
      const others = [1, 2, 3, 4].map((place) => values[`--${field}-${place}`]);
      expect(new Set(others).size).toBe(4);
      expect(others).not.toContain(values[`--${field}`]);
    }
  });

  it("never leaves a hole, also when all colours are the same", () => {
    for (const colors of [["#123456", "#123456"], ["#ffffff", "#fffffe", "#ffffff"], ["#000000", "#ffffff"]])
      for (const value of Object.values(paint(colors))) expect(value).toMatch(/^(#[0-9a-f]{6}|\d+)$/);
  });
});

describe("opening", () => {
  const tab = (colors: string[], hash = "") => JSON.stringify({ colors, hash });
  const DEVICE = '["#010203","#040506"]';

  it("takes a link first, then this tab, then the last visit", () => {
    expect(opening("#p=112233-445566", tab(["#aabbcc", "#ddeeff"]), DEVICE)).toEqual(["#112233", "#445566"]);
    expect(opening("", tab(["#aabbcc", "#ddeeff"]), DEVICE)).toEqual(["#aabbcc", "#ddeeff"]);
    expect(opening("", null, DEVICE)).toEqual(["#010203", "#040506"]);
  });

  it("knows that the note of a tab is newer than the address it was written under", () => {
    // Reloaded before the address caught up with the last change.
    expect(opening("#p=112233-445566", tab(["#aabbcc", "#ddeeff"], "#p=112233-445566"), DEVICE)).toEqual(["#aabbcc", "#ddeeff"]);
    // Somebody opened another link in the same tab.
    expect(opening("#p=000000-ffffff", tab(["#aabbcc", "#ddeeff"], "#p=112233-445566"), DEVICE)).toEqual(["#000000", "#ffffff"]);
  });

  it("finds nothing in what is not a palette", () => {
    for (const bad of [null, "", "{}", "not json", '["#aabbcc"]', '["red","blue"]', "[1,2,3]", "7"]) expect(opening("#p=zz-1", bad, bad), String(bad)).toBeNull();
  });

  it("reads short colours and stops at ten", () => {
    expect(opening("#p=fa0-000", null, null)).toEqual(["#ffaa00", "#000000"]);
    expect(opening(`#p=${Array.from({ length: 14 }, (_, index) => `0000${10 + index}`).join("-")}`, null, null)).toHaveLength(10);
  });
});

describe("dress", () => {
  it("works as text, before any other script", () => {
    const style = new Map<string, string>();
    const marks: string[] = [];
    const root = { style: { setProperty: (name: string, value: string) => style.set(name, value) }, setAttribute: (name: string) => marks.push(name) };
    const locked = {
      getItem: () => {
        throw new Error("Storage is not allowed here");
      },
    };
    const run = new Function("location", "sessionStorage", "localStorage", "document", `(${dress.toString()})(${paint.toString()}, ${opening.toString()}, "a", "b")`);
    run({ hash: "" }, locked, locked, { documentElement: root });
    expect(marks).toEqual([]);
    run({ hash: "" }, locked, { getItem: () => '["#010203","#fefefe"]' }, { documentElement: root });
    expect(marks).toEqual(["data-own"]);
    expect(style.get("--c0")).toBe("#010203");
    expect(style.get("--n")).toBe("2");
  });
});
