import { afterEach, describe, expect, it } from "vitest";
import { setDictionary } from "@/i18n";
import { DEFAULT_PALETTE } from "@/lib/site";
import { formatOklch } from "./convert";
import { FORMATS, hasNotation, isCode, paletteToExport, scaleToExport, type Sheet, themesToTokens, toBlob, toScss, toSvg, toText } from "./export";
import { parseColor } from "./parse";
import { makeThemes, ROLES } from "./roles";
import { readAse, readGpl } from "./swatches";

const sheet: Sheet = { colors: paletteToExport(["#3d1145", "#ffd34d"], "Night Swim"), title: "Night swim", notation: "hex", prefix: "Night Swim" };
afterEach(() => setDictionary("en", {}));

describe("code", () => {
  it("writes CSS variables", () => {
    expect(toText("css", sheet)).toBe(":root {\n  --night-swim-1: #3D1145; /* Deep Magenta */\n  --night-swim-2: #FFD34D; /* Light Amber */\n}\n");
  });

  it("writes a theme for Tailwind and a map for SCSS", () => {
    expect(toText("tailwind", sheet)).toContain("@theme {\n  --color-night-swim-1: #3D1145;\n  --color-night-swim-2: #FFD34D;\n}");
    expect(toText("scss", sheet)).toContain('$night-swim: (\n  "night-swim-1": $night-swim-1,\n  "night-swim-2": $night-swim-2,\n);');
    // The map never takes the name of a colour.
    expect(toScss(paletteToExport(["#000000"], "palette"), "hex", "Palette 1")).toContain("$palette-1-map: (");
  });

  it("means the same colours in every notation", () => {
    for (const { id } of FORMATS.filter((format) => hasNotation(format.id)))
      for (const notation of ["hex", "rgb", "hsl", "oklch"] as const) {
        const values = [...toText(id, { ...sheet, notation }).matchAll(/^\s*(?:--|\$)[\w-]+: ([^;(\n]*(?:\([^)\n]*\))?);/gm)].map((match) => parseColor(match[1]));
        expect(values, `${id} ${notation}`).toEqual(["#3d1145", "#ffd34d"]);
      }
  });

  it("writes JSON and design tokens that can be read again", () => {
    expect(JSON.parse(toText("json", sheet))).toEqual({
      name: "Night swim",
      colors: [
        { name: "night-swim-1", label: "Deep Magenta", hex: "#3D1145", rgb: "rgb(61 17 69)", hsl: "hsl(290.8 60.5% 16.9%)", oklch: formatOklch("#3d1145") },
        { name: "night-swim-2", label: "Light Amber", hex: "#FFD34D", rgb: "rgb(255 211 77)", hsl: "hsl(45.2 100% 65.1%)", oklch: formatOklch("#ffd34d") },
      ],
    });
    const tokens = JSON.parse(toText("tokens", sheet));
    expect(tokens["night-swim"].$type).toBe("color");
    expect(tokens["night-swim"]["night-swim-2"]).toEqual({ $value: { colorSpace: "srgb", components: [1, 0.8275, 0.302], alpha: 1, hex: "#ffd34d" }, $description: "Light Amber" });
  });

  it("writes both themes of an interface as tokens", () => {
    const themes = makeThemes(DEFAULT_PALETTE);
    const tokens = JSON.parse(themesToTokens(themes));
    for (const id of ["light", "dark"] as const) for (const role of ROLES) expect(tokens[id][role].$value.hex).toBe(themes[id][role]);
  });

  it("names scales by their steps, and copes with names that hold no letters", () => {
    expect(scaleToExport([{ step: 50, hex: "#ffffff" }], "Crème brûlée")[0].name).toBe("creme-brulee-50");
    expect(scaleToExport([{ step: 50, hex: "#ffffff" }], "日本")[0].name).toBe("brand-50");
    expect(paletteToExport(["#ffffff"], "2024")[0].name).toBe("palette-2024-1");
  });
});

describe("files", () => {
  it("every format gives a file, and text formats the text that is shown", async () => {
    for (const { id, ending } of FORMATS) {
      expect(ending).toMatch(/^[a-z.]+$/);
      if (id === "png") continue;
      const blob = await toBlob(id, sheet);
      expect(blob.size, id).toBeGreaterThan(20);
      if (isCode(id)) expect(await blob.text()).toBe(toText(id, sheet));
    }
  });

  it("swatch files hold the same colours and names", async () => {
    const wanted = { title: "Night swim", swatches: [{ name: "Deep Magenta", hex: "#3d1145" }, { name: "Light Amber", hex: "#ffd34d" }], unread: 0 };
    expect(readAse(new Uint8Array(await (await toBlob("ase", sheet)).arrayBuffer()))).toEqual({ ...wanted, estimated: 0, cutShort: false });
    expect(readGpl(toText("gpl", sheet))).toEqual(wanted);
  });

  it("draws a sheet that stays valid XML", () => {
    const svg = toSvg(paletteToExport(DEFAULT_PALETTE, "x"), `Fish & "chips" <b> \ud800`);
    expect(svg).toContain("Fish &amp; &quot;chips&quot; &lt;b&gt; \ufffd");
    expect(svg.match(/<rect/g)).toHaveLength(6);
    expect(svg.match(/<text/g)).toHaveLength(11);
  });

  it("starts from the right in Arabic", () => {
    setDictionary("ar", {});
    const svg = toSvg(paletteToExport(["#111111", "#eeeeee"], "x"), "x");
    expect(svg).toContain('<rect x="600" width="600" height="518" fill="#111111"/>');
    expect(svg).toContain('direction="ltr" text-anchor="end"');
  });
});
