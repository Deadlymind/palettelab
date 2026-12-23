import { describe, expect, it } from "vitest";
import { deltaE, hexToRgb } from "./convert";
import { readAse, readGpl, toAse, toGpl } from "./swatches";

const bytes = (text: string) => Uint8Array.from(text.replace(/\s+/g, "").match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));

describe("Adobe swatch exchange", () => {
  it("writes exactly these bytes", () => {
    // Put together by hand from the description of the format: a group "Ab" with one colour "R", #ff0080.
    const byHand = bytes(`
      41534546 0001 0000 00000003
      c001 00000008 0003 0041 0062 0000
      0001 00000018 0002 0052 0000 52474220 3f800000 00000000 3f008081 0000
      c002 00000000`);
    expect([...toAse("Ab", [{ name: "R", hex: "#ff0080" }])]).toEqual([...byHand]);
  });

  it("reads back what it wrote, for every letter", () => {
    const swatches = [
      { name: "Deep Plum", hex: "#3d1145" },
      { name: "Größe 大きい 🎨", hex: "#ffe9f0" },
      { name: "أزرق", hex: "#010203" },
    ];
    expect(readAse(toAse("Nächtliches Freibad", swatches))).toEqual({ title: "Nächtliches Freibad", swatches, unread: 0, estimated: 0, cutShort: false });
    expect(readAse(toAse("", []))).toEqual({ title: "", swatches: [], unread: 0, estimated: 0, cutShort: false });
  });

  it("leaves out a colour that is no number or of no known kind, and counts it", () => {
    // By hand: 7fc00000 is "not a number", 7f800000 is endless, "HSB " is no kind of colour this format has.
    const file = bytes(`
      41534546 0001 0000 00000004
      0001 00000018 0002 0041 0000 52474220 3f800000 00000000 7fc00000 0000
      0001 00000018 0002 0042 0000 52474220 7f800000 00000000 00000000 0000
      0001 00000018 0002 0043 0000 48534220 3f800000 00000000 00000000 0000
      0001 00000018 0002 0044 0000 52474220 00000000 3f800000 00000000 0000`);
    expect(readAse(file)).toEqual({ title: "", swatches: [{ name: "D", hex: "#00ff00" }], unread: 3, estimated: 0, cutShort: false });
  });

  it("cuts a very long name between two signs", () => {
    const [{ name }] = readAse(toAse("", [{ name: `${"a".repeat(119)}🎨🎨`, hex: "#000000" }])).swatches;
    expect(name).toBe(`${"a".repeat(119)}🎨`);
  });

  it("reads greyscale, CMYK and Lab, and says which colours are an estimate", () => {
    const file = bytes(`
      41534546 0001 0000 00000004
      0001 00000010 0002 0047 0000 47726179 3f000000 0000
      0001 0000001c 0002 0043 0000 434d594b 00000000 3f800000 3f800000 00000000 0000
      0001 00000018 0002 004c 0000 4c414220 3f800000 00000000 00000000 0000
      0001 00000018 0002 0056 0000 4c414220 3f19999a c2c80000 42a00000 0000`);
    const read = readAse(file);
    expect(read.swatches.slice(0, 2)).toEqual([{ name: "G", hex: "#808080" }, { name: "C", hex: "#ff0000" }]);
    expect(deltaE(read.swatches[2].hex, "#ffffff")).toBeLessThan(0.01);
    // The last one is a green that no screen can show.
    expect(hexToRgb(read.swatches[3].hex).r).toBe(0);
    expect(read.estimated).toBe(2);
  });

  it("refuses other files and survives one that was cut off", () => {
    expect(() => readAse(bytes("89504e470d0a1a0a00000000"))).toThrow();
    expect(() => readAse(new Uint8Array(3))).toThrow();
    const whole = toAse("Ab", [{ name: "R", hex: "#ff0080" }, { name: "G", hex: "#00ff00" }]);
    expect(readAse(whole.slice(0, whole.length - 20))).toMatchObject({ swatches: [{ name: "R", hex: "#ff0080" }], cutShort: true });
    expect(readAse(whole.slice(0, whole.length - 3)).cutShort).toBe(true);
    expect(readAse(whole).cutShort).toBe(false);
  });
});

describe("GIMP palette", () => {
  it("writes exactly this text", () => {
    expect(toGpl("Night swim", [{ name: "Deep Plum", hex: "#3d1145" }, { name: "", hex: "#ffffff" }])).toBe("GIMP Palette\nName: Night swim\nColumns: 2\n#\n 61  17  69\tDeep Plum\n255 255 255\t#ffffff\n");
  });
  it("keeps a name with line breaks on one line", () => {
    expect(toGpl("a\nName: b", [{ name: "x\r\n1 2 3 y", hex: "#000000" }]).split("\n")).toHaveLength(6);
  });
  it("reads files of other programs", () => {
    const text = "\uFEFFGIMP Palette\r\nName: Web\r\nColumns: 3\r\n# a remark\r\n255 0 0 Red\r\n  0   0 128\tNavy blue\r\n12 12 12\r\n999 0 0 no\r\nrubbish\r\n";
    expect(readGpl(text)).toEqual({ title: "Web", swatches: [{ name: "Red", hex: "#ff0000" }, { name: "Navy blue", hex: "#000080" }, { name: "", hex: "#0c0c0c" }], unread: 1 });
    expect(() => readGpl("JASC-PAL\n0100\n")).toThrow();
  });
  it("reads the palettes of Aseprite, where a fourth number says how opaque a colour is", () => {
    const rows = "\n#\n  0   0   0   0 Transparent\n255   0   0 255 Untitled\n 15 110 116 128 Flame 7\n  1   2   3 255\n";
    expect(readGpl(`GIMP Palette\nChannels: RGBA${rows}`).swatches).toEqual([{ name: "Untitled", hex: "#ff0000" }, { name: "Flame 7", hex: "#0f6e74" }, { name: "", hex: "#010203" }]);
    // Without that line the number belongs to the name.
    expect(readGpl(`GIMP Palette${rows}`).swatches[2]).toEqual({ name: "128 Flame 7", hex: "#0f6e74" });
  });
});
