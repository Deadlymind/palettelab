import { describe, expect, it } from "vitest";
import { DEFAULT_PALETTE } from "@/lib/site";
import { contrastRatio } from "./contrast";
import { generatePalette, HARMONIES, seededRng } from "./harmony";
import { checkTheme, makeThemes, ROLES, suggestLeads, themesToCss } from "./roles";

const difficult = [
  ["#777777", "#888888"],
  ["#000000", "#ffffff"],
  ["#ffffff", "#ffffff"],
  ["#ff0000", "#00ff00", "#0000ff"],
  ["#ffff00", "#ffffe0", "#fffacd"],
  ["#0a0a0a", "#101010", "#141414"],
  DEFAULT_PALETTE,
];

describe("interface colours", () => {
  it("pass every check in both themes, whatever the palette", () => {
    const palettes = [...difficult];
    for (const { id } of HARMONIES) for (let seed = 0; seed < 8; seed++) palettes.push(generatePalette(id, Array.from({ length: 2 + seed }, () => ({ hex: "#000000", locked: false })), seededRng(seed)));
    for (const colors of palettes) {
      const themes = makeThemes(colors);
      for (const id of ["light", "dark"] as const)
        for (const { front, behind, ratio, target } of checkTheme(themes[id])) expect(ratio, `${colors.join(" ")} ${id}: ${front} on ${behind}`).toBeGreaterThanOrEqual(target);
    }
  });

  it("give a light page a light ground and a dark page a dark one", () => {
    for (const colors of difficult) {
      const { light, dark } = makeThemes(colors);
      expect(contrastRatio(light.background, "#ffffff"), colors.join(" ")).toBeLessThan(1.25);
      expect(contrastRatio(dark.background, "#000000"), colors.join(" ")).toBeLessThan(1.35);
    }
  });

  it("use the palette's own colours where they work", () => {
    const { light } = makeThemes(DEFAULT_PALETTE);
    expect(DEFAULT_PALETTE).toContain(light.text);
    expect(DEFAULT_PALETTE).toContain(light.highlight);
  });

  it("follow a choice", () => {
    const { light, dark } = makeThemes(DEFAULT_PALETTE, { accent: "#0f6e74", highlight: "#e8607f" });
    expect(light.accent).toBe("#0f6e74");
    expect(light.highlight).toBe("#e8607f");
    // Too dark for the dark page: a lighter one of the same hue takes its place.
    expect(contrastRatio(dark.accent, dark.background)).toBeGreaterThanOrEqual(3);
  });

  it("lead with black and white when a palette has no colour", () => {
    const { light, dark } = makeThemes(["#000000", "#ffffff"]);
    expect(light.accent).toBe(light.text);
    expect(dark.accent).toBe(dark.text);
  });

  it("suggest two different leads", () => {
    const { accent, highlight } = suggestLeads(DEFAULT_PALETTE);
    expect(accent).not.toBe(highlight);
    expect(suggestLeads(["#112233", "#112233"])).toEqual({ accent: "#112233", highlight: "#112233" });
  });
});

describe("themesToCss", () => {
  it("prints every role three times: light, by the device, and forced dark", () => {
    const css = themesToCss(makeThemes(DEFAULT_PALETTE), (hex) => hex);
    for (const role of ROLES) expect(css.match(new RegExp(`--${role}: #[0-9a-f]{6};`, "g")), role).toHaveLength(3);
    expect(css.split("{")).toHaveLength(css.split("}").length);
  });
});
