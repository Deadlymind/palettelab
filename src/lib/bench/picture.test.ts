import { beforeEach, describe, expect, it } from "vitest";
import type { PixelData } from "@/lib/color/quantize";
import { askForPoints, forgetPicture, resetPoints } from "./picture";
import { type Picture, picture, points } from "./state";

/** Six stripes, each of one colour. */
const STRIPES = [[200, 30, 30], [30, 120, 200], [240, 210, 50], [20, 20, 20], [240, 240, 240], [40, 160, 90]];
const pixels: PixelData = { width: 60, height: 20, data: Array.from({ length: 1200 }, (_, at) => [...STRIPES[Math.floor((at % 60) / 10)], 255]).flat() };
const hexes = () => points.get().list.map(({ hex }) => hex);

/** What a drag does. */
const place = (index: number, hex: string) => points.set({ ...points.get(), placed: true, list: points.get().list.map((point, at) => (at === index ? { x: 0.5, y: 0.5, hex } : point)) });

describe("the points on a picture", () => {
  beforeEach(() => {
    forgetPicture();
    picture.set({ url: "blob:nothing", name: "stripes", width: 60, height: 20, pixels: pixels as Picture["pixels"] });
    askForPoints(3);
  });

  it("are found again for every number, as long as nobody has moved one", () => {
    askForPoints(6);
    expect(hexes().sort()).toEqual(["#141414", "#1e78c8", "#28a05a", "#c81e1e", "#f0d232", "#f0f0f0"]);
    expect(points.get().placed).toBe(false);
  });

  it("stay where somebody has placed them when there is one more or less", () => {
    place(0, "#123456");
    const before = hexes();
    askForPoints(4);
    expect(hexes().slice(0, 3)).toEqual(before);
    expect(new Set(hexes()).size).toBe(4);
    askForPoints(2);
    expect(hexes()).toEqual(before.slice(0, 2));
  });

  it("can be put back where they were found, and from there to where somebody had them", () => {
    const found = hexes();
    expect(resetPoints()).toBeNull();
    place(1, "#123456");
    const undo = resetPoints();
    expect(hexes()).toEqual(found);
    undo?.();
    expect(hexes()[1]).toBe("#123456");
    expect(points.get().placed).toBe(true);
  });

  it("do not come back on another picture", () => {
    place(1, "#123456");
    const undo = resetPoints();
    picture.set({ ...(picture.get() as Picture), name: "another" });
    undo?.();
    expect(hexes()).not.toContain("#123456");
  });
});
