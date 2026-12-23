import { describe, expect, it } from "vitest";
import { deltaE, formatColor, hexToOklch, type Notation } from "./convert";
import { CSS_NAMES } from "./css-names";
import { maxChroma, parseAs, parseColor, readColor } from "./parse";

describe("parseColor", () => {
  it("reads hex in every common form", () => {
    for (const text of ["#ff6347", "ff6347", "#FF6347", " #ff6347 ", "#ff6347;", "#ff6347ff"]) expect(parseColor(text), text).toBe("#ff6347");
    expect(parseColor("#f64")).toBe("#ff6644");
    expect(parseColor("#f648")).toBe("#ff6644");
  });

  it("reads names", () => {
    expect(CSS_NAMES.size).toBe(148);
    expect(parseColor("tomato")).toBe("#ff6347");
    expect(parseColor("RebeccaPurple")).toBe("#663399");
    expect(parseColor("tomatoes")).toBeNull();
  });

  // Most of these are the ways in which the CSS Color 4 specification writes #008000.
  it.each([
    ["rgb(255 99 71)", "#ff6347"],
    ["rgb(255, 99, 71)", "#ff6347"],
    ["rgba(100%, 38.8%, 27.8%, 0.5)", "#ff6347"],
    ["hsl(120 100% 25%)", "#008000"],
    ["hsl(0.5turn, 100%, 50%)", "#00ffff"],
    ["hsl(-120 100% 50%)", "#0000ff"],
    ["hwb(90 10% 10%)", "#80e61a"],
    ["hwb(0 60% 60%)", "#808080"],
    ["lab(46.2775% -47.5621 48.5837)", "#008000"],
    ["lab(100 0 0)", "#ffffff"],
    ["lch(46.2775% 67.9892 134.3912)", "#008000"],
    ["lch(29.2345% 44.2 27)", "#7d2329"],
    ["oklab(51.975% -0.1403 0.10768)", "#008000"],
    ["oklch(51.975% 0.17686 142.495)", "#008000"],
    ["oklch(0.7016 0.3225 328.363)", "#ff00ff"],
    ["color(srgb 0 0.50196 0)", "#008000"],
    ["color(srgb-linear 0 0.21586 0)", "#008000"],
    ["color(display-p3 0.21604 0.49418 0.13151)", "#008000"],
    ["color(a98-rgb 0.281363 0.498012 0.116746)", "#008000"],
    ["color(rec2020 0.235202 0.431704 0.085432)", "#008000"],
    ["color(prophoto-rgb 0.230479 0.395789 0.129968)", "#008000"],
    ["color(xyz 0.07719 0.15438 0.02573)", "#008000"],
    ["color(xyz-d50 0.08314 0.15475 0.02096)", "#008000"],
    ["rgb(none 128 none)", "#008000"],
  ])("reads %s", (text, hex) => {
    const read = parseColor(text);
    expect(read).toBeTruthy();
    expect(deltaE(read as string, hex), `${text} gave ${read}`).toBeLessThan(0.006);
  });

  it("keeps the transparency apart", () => {
    expect(readColor("rgb(0 0 0 / 40%)")).toEqual({ hex: "#000000", alpha: 0.4, toned: false });
    expect(readColor("rgba(0,0,0,.25)")).toEqual({ hex: "#000000", alpha: 0.25, toned: false });
    expect(readColor("#00000080")?.alpha).toBeCloseTo(0.502, 3);
    expect(readColor("#fff")?.alpha).toBe(1);
  });

  it("refuses what is not a colour", () => {
    for (const text of ["", "#", "#12", "#12345", "#1234567", "rgb()", "rgb(1 2)", "rgb(1 2 3 4 5)", "rgb(a b c)", "hsl(10px 1% 1%)", "url(#fff)", "color(foo 1 1 1)", "var(--x)", "rgb(1..2 3 4)", "currentColor"])
      expect(parseColor(text), text).toBeNull();
  });

  it("brings colours beyond the screen back without turning their hue", () => {
    const hex = parseColor("oklch(0.7 0.4 150)") as string;
    expect(Math.abs(hexToOklch(hex).h - 150)).toBeLessThan(1.5);
    expect(Math.abs(hexToOklch(hex).l - 0.7)).toBeLessThan(0.01);
  });

  it("says when it had to do that, and not for colours on the very edge", () => {
    for (const text of ["oklch(0.7 0.4 150)", "color(display-p3 0 1 0)", "lab(60 -100 80)", "color(srgb 1.2 0 0)"]) expect(readColor(text)?.toned, text).toBe(true);
    for (const text of ["lab(100 0 0)", "oklch(0.7016 0.3225 328.363)", "oklch(0.86644 0.29483 142.495)", "oklch(0 0 0)", "color(srgb 1 0 1)", "hsl(120 100% 50%)", "#0f0"]) expect(readColor(text)?.toned, text).toBe(false);
  });

  it("gives back exactly the colour the app prints, in every notation", () => {
    for (const hex of ["#0f6e74", "#ffe9f0", "#3d1145", "#ffd34d", "#e8607f", "#000000", "#ffffff", "#7f7f7f", "#00ff00", "#0000ff"])
      for (const notation of ["hex", "rgb", "hsl", "oklch"] as Notation[]) expect(parseColor(formatColor(hex, notation)), `${hex} ${notation}`).toBe(hex);
  });
});

describe("parseAs", () => {
  it("takes bare numbers in the field of their notation", () => {
    expect(parseAs("255, 99, 71", "rgb")).toBe("#ff6347");
    expect(parseAs("120 100% 25%", "hsl")).toBe("#008000");
    expect(parseAs("0.51975 0.17686 142.495", "oklch")).toBe("#008000");
    expect(parseAs("255, 99, 71", "hex")).toBeNull();
    expect(parseAs("tomato", "oklch")).toBe("#ff6347");
  });
});

describe("maxChroma", () => {
  it("is the edge of what a screen can show", () => {
    const { l, c, h } = hexToOklch("#ff0000");
    expect(maxChroma(l, h)).toBeCloseTo(c, 2);
    expect(maxChroma(1, 100)).toBeLessThan(0.01);
    expect(maxChroma(0, 100)).toBeLessThan(0.01);
  });
});
