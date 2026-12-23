import { describe, expect, it } from "vitest";
import { collectColors, pickDistinct } from "./collect";
import { FORMATS, isCode, paletteToExport, toText } from "./export";

const hexes = (text: string) => collectColors(text).colors.map(({ hex }) => hex);

describe("collectColors", () => {
  it("reads a style sheet, the most frequent colour first", () => {
    const css = `
      /* old: #ff0000 */
      :root { --brand: #0f6e74; --paper: hsl(0 0% 100%); }
      a { color: #0F6E74; background: rgb(61 17 69 / 80%) url(sprite.svg#fade) }
      #add, #bad .card { border: 1px solid tomato; box-shadow: 0 1px 2px rgba(0,0,0,.2) }
      .x { fill: url(#abc); animation-name: red; font-family: Tan, serif; grid-area: linen }
    `;
    const { colors, seeThrough, leftOut } = collectColors(css);
    expect(colors).toEqual([
      { hex: "#0f6e74", count: 2, from: "--brand" },
      { hex: "#ffffff", count: 1, from: "--paper" },
      { hex: "#3d1145", count: 1, from: "background" },
      { hex: "#ff6347", count: 1, from: "border" },
      { hex: "#000000", count: 1, from: "box-shadow" },
    ]);
    expect({ seeThrough, leftOut }).toEqual({ seeThrough: 2, leftOut: 1 });
  });

  it("reads SVG, also inside a data address", () => {
    expect(hexes(`<svg><path fill="navy" stroke='#FC0'/><use href="#abc"/><stop stop-color="gold"/></svg>`)).toEqual(["#000080", "#ffcc00", "#ffd700"]);
    expect(hexes(`url("data:image/svg+xml,%3Cpath fill='%23e8607f'/%3E")`)).toEqual(["#e8607f"]);
  });

  it("reads JSON and code, but not the names of things", () => {
    expect(hexes(`{ "name": "Red", "value": "#e53935", "accent": "gold", "label": "teal" }`)).toEqual(["#e53935", "#ffd700"]);
    expect(hexes(`const theme = { primary: 0x3f51b5, link: "tomato" }`)).toEqual(["#3f51b5", "#ff6347"]);
  });

  it("finds in the files of this app just the colours that went in, whatever they are called there", () => {
    // Two of these are described as "Teal" and "Magenta", which are colours of CSS as well.
    const colors = ["#0f6e74", "#ffe9f0", "#3d1145", "#ffd34d", "#e8607f"];
    const sheet = { colors: paletteToExport(colors, "palette"), title: "Tomato", notation: "hex" as const, prefix: "palette" };
    expect(sheet.colors.map(({ label }) => label).join()).toMatch(/Teal.*Magenta/);
    for (const { id } of FORMATS) if (isCode(id) && id !== "gpl") expect(hexes(toText(id, sheet)), id).toEqual(colors);
    expect(hexes(`{ "a": { "$value": "#0f6e74", "$description": "Teal and gold", "comment": "red" } }`)).toEqual(["#0f6e74"]);
  });

  it("leaves out what stands behind two strokes, but not in a list or an address", () => {
    expect(collectColors("$a: #0f6e74; // was #ff0000\n  // $b: rgb(1 2 3);\nconst theme = { ink: '#3d1145', // not #000000\n}")).toMatchObject({ colors: [{ hex: "#0f6e74" }, { hex: "#3d1145" }], leftOut: 3 });
    expect(hexes("#0f6e74 // #ffd34d // #e8607f")).toEqual(["#0f6e74", "#ffd34d", "#e8607f"]);
    expect(hexes("a { background: url(//example.com/a.png) #0f6e74 } b { background: url(https://example.com) #ffd34d }")).toEqual(["#0f6e74", "#ffd34d"]);
  });

  it("reads running text without taking numbers and hashtags for colours", () => {
    expect(hexes("Our teal is #0f6e74, text is #333. See issue #123 and https://example.com/#abc")).toEqual(["#0f6e74", "#333333"]);
    expect(hexes("A red car in a tan garage &#169; &#8212;")).toEqual([]);
  });

  it("reads a plain list of names", () => {
    expect(hexes("tomato, teal\n#fc0  oklch(0.51975 0.17686 142.495)")).toEqual(["#ff6347", "#008080", "#ffcc00", "#008000"]);
    expect(hexes("Teal and #FFE9F0")).toEqual(["#008080", "#ffe9f0"]);
    expect(hexes("- tomato\n- teal & navy\n• red/blue")).toEqual(["#ff6347", "#008080", "#000080", "#ff0000", "#0000ff"]);
    expect(hexes("Paint it red and wait for the tan")).toEqual([]);
    expect(hexes("and, or, with")).toEqual([]);
  });

  it("leaves out what is fully transparent, and never fails", () => {
    expect(hexes("a{color:rgba(0,0,0,0)} b{color:#ffff}")).toEqual(["#ffffff"]);
    expect(collectColors("a{color:rgba(0,0,0,0)} b{color:#0000} /* was #fc0, see issue #123 */ <!-- hsl(0 0% 50%) -->")).toEqual({ colors: [], seeThrough: 0, toned: 0, leftOut: 4 });
    for (const text of ["", " ", "#", "rgb(", "#12345", "{}{}{}", "🎨"]) expect(hexes(text), text).toEqual([]);
  });

  it("counts the places that ask for more than a screen can show", () => {
    const { colors, toned } = collectColors(":root{--calm:oklch(0.55 0.08 200);--loud:oklch(72.3% 0.219 149.579)} b{color:color(display-p3 0 1 0)} i{color:rgb(0 201 80)}");
    expect(colors).toHaveLength(4);
    expect(toned).toBe(2);
  });

  it("stays quick with a large file", () => {
    const large = Array.from({ length: 20_000 }, (_, index) => `.c${index}{color:#${index.toString(16).padStart(6, "0")};background:tomato}`).join("\n");
    const start = performance.now();
    expect(collectColors(large).colors).toHaveLength(20_001);
    expect(performance.now() - start).toBeLessThan(4000);
  });

  it("stays quick with one endless word or line", () => {
    // A picture written as text took 19 seconds at a third of this size, a line of dashes 26.
    const long = 200_000;
    for (const [name, text] of [
      ["a word", "iVBORw0KGgo".repeat(long / 11)],
      ["dashes", "-".repeat(long)],
      ["remarks without an end", "/*<!--".repeat(long / 6)],
      ["colours in one line", "#0f6e74 ".repeat(long / 8)],
    ]) {
      const start = performance.now();
      collectColors(text);
      expect(performance.now() - start, name).toBeLessThan(2000);
    }
  });
});

describe("pickDistinct", () => {
  it("skips near doubles and stops in time", () => {
    const found = ["#fafafa", "#fbfbfb", "#0f6e74", "#106f75", "#ff6347"].map((hex) => ({ hex, count: 1, from: "" }));
    expect(pickDistinct(found, 10)).toEqual(["#fafafa", "#0f6e74", "#ff6347"]);
    expect(pickDistinct(found, 2)).toEqual(["#fafafa", "#0f6e74"]);
  });
});
