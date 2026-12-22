import { describe, expect, it } from "vitest";
import { toAse, toGpl } from "@/lib/color/swatches";
import { NotForUs, openFile } from "./files";
import { packLibrary } from "./library";

const file = (content: BlobPart, name: string, type = "") => new File([content], name, { type });
const pair = [
  { name: "Deep end", hex: "#0f6e74" },
  { name: "Towel", hex: "#ffd34d" },
];

describe("openFile", () => {
  it("knows swatch files by how they begin, whatever they are called", async () => {
    expect(await openFile(file(toAse("Pool", pair), "download"))).toMatchObject({ kind: "swatches", title: "Pool", estimated: 0, colors: [{ hex: "#0f6e74", from: "Deep end", count: 1 }, { hex: "#ffd34d" }] });
    expect(await openFile(file(toGpl("Pool", pair), "pool.txt", "text/plain"))).toMatchObject({ kind: "swatches", title: "Pool", colors: [{ hex: "#0f6e74" }, { hex: "#ffd34d", from: "Towel" }] });
  });

  it("takes the name of the file when the swatches have none, and keeps doubles in their place", async () => {
    const opened = await openFile(file("GIMP Palette\n#\n15 110 116\n15 110 116\n255 211 77\n", "pool side.gpl"));
    expect(opened).toMatchObject({ kind: "swatches", title: "pool side", all: ["#0f6e74", "#0f6e74", "#ffd34d"], colors: [{ hex: "#0f6e74", count: 2 }, { hex: "#ffd34d", count: 1 }] });
  });

  it("tells a library from other JSON", async () => {
    const library = packLibrary([{ id: "a", name: "Pool", tags: [], colors: ["#0f6e74", "#ffd34d"], createdAt: 0 }]);
    expect((await openFile(file(library, "library.json", "application/json"))).kind).toBe("library");
    expect((await openFile(file('{"brand": {"$value": "#0f6e74"}, "text": {"$value": "#3d1145"}}', "tokens.json", "application/json"))).kind).toBe("text");
  });

  it("reads the colours of a drawing, but looks at one without any", async () => {
    expect((await openFile(file('<svg><rect fill="#0f6e74"/><rect fill="#ffd34d"/></svg>', "a.svg", "image/svg+xml"))).kind).toBe("text");
    expect((await openFile(file('<svg><image href="data:image/png;base64,AAAA"/></svg>', "b.svg", "image/svg+xml"))).kind).toBe("image");
  });

  it("hands on pictures and refuses what it cannot read", async () => {
    expect((await openFile(file(new Uint8Array([137, 80, 78, 71, 0, 0]), "photo.png", "image/png"))).kind).toBe("image");
    await expect(openFile(file(new Uint8Array([80, 75, 3, 4, 0, 0]), "archive.zip", "application/zip"))).rejects.toThrow(NotForUs);
  });
});
