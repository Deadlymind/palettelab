import { describe, expect, it } from "vitest";
import { addClassic, cleanTags, mergeLibrary, nameOf, news, packLibrary, readLibrary, type Saved, searchLibrary, tagsOf, takeBack, unpackLibrary } from "./library";

const saved = (id: string, name: string, colors: string[], tags: string[] = []): Saved => ({ id, name, tags, colors, createdAt: 1_700_000_000_000 });
const swim = saved("1", "Night swim", ["#3d1145", "#ffd34d"], ["Client", "summer"]);
const plain = saved("2", "", ["#0f6e74", "#ffe9f0"]);
let count = 0;
const id = () => `new${++count}`;

describe("tags", () => {
  it("are split at commas, trimmed and kept once", () => {
    expect(cleanTags(" Client, spring 26 ,, client; #print\nweb، café ")).toEqual(["Client", "spring 26", "print", "web", "café"]);
    expect(cleanTags(["a", 5, null, "A"])).toEqual(["a"]);
    expect(cleanTags("x".repeat(80))[0]).toHaveLength(30);
    expect(cleanTags(Array.from({ length: 30 }, (_, index) => `t${index}`))).toHaveLength(12);
    expect(cleanTags(undefined)).toEqual([]);
  });
  it("are counted", () => {
    expect(tagsOf([swim, saved("3", "x", plain.colors, ["client"])])).toEqual([{ tag: "Client", count: 2 }, { tag: "summer", count: 1 }]);
  });
});

describe("storage", () => {
  it("reads palettes that were saved before there were tags", () => {
    expect(readLibrary('[{"id":"a","name":"Old one","colors":["#112233","#445566"],"createdAt":5}]')).toEqual([{ id: "a", name: "Old one", tags: [], colors: ["#112233", "#445566"], createdAt: 5 }]);
  });
  it("survives anything else", () => {
    for (const raw of [null, "", "nope", "{}", "[1,null]", '[{"id":"a","colors":["#000"]}]']) expect(readLibrary(raw)).toEqual([]);
  });
});

describe("search", () => {
  const list = [swim, plain];
  const found = (query: string, tag: string | null = null) => searchLibrary(list, query, tag).map((one) => one.id);
  it("finds names, tags, hex values and colour names", () => {
    expect(found("")).toEqual(["1", "2"]);
    expect(found("NIGHT")).toEqual(["1"]);
    expect(found("summer swim")).toEqual(["1"]);
    expect(found("#0f6e")).toEqual(["2"]);
    expect(found("amber")).toEqual(["1"]);
    expect(found("night teal")).toEqual([]);
    expect(found("", "CLIENT")).toEqual(["1"]);
    expect(found("teal", "client")).toEqual([]);
  });
});

describe("saving a palette that is there already", () => {
  it("takes another name and more tags", () => {
    expect(news(swim, " Moon  swim ", "print, SUMMER")).toEqual({ name: "Moon swim", tags: ["Client", "summer", "print"] });
    expect(news(plain, "", "print")).toEqual({ name: "", tags: ["print"] });
  });
  it("says when that is nothing new", () => {
    expect(news(swim, "", "")).toBeNull();
    expect(news(swim, "Night swim", "client")).toBeNull();
    expect(news({ ...swim, tags: Array.from({ length: 12 }, (_, index) => `t${index}`) }, "", "one too many")).toBeNull();
  });
});

describe("undo", () => {
  const [a, b, c, d] = ["a", "b", "c", "d"].map((name) => saved(name, name, ["#000000", "#ffffff"]));
  const names = (list: Saved[]) => list.map((entry) => entry.name).join("");
  it("takes back exactly one change, whatever came after it", () => {
    // d was saved in another tab in the meantime.
    expect(names(takeBack([d, a, b, c], [b, c], [a, b, c]))).toBe("dbc");
    expect(names(takeBack([d, a, c], [a, b, c], [a, c]))).toBe("dabc");
    expect(names(takeBack([b, c], [a, b, c], [b, c]))).toBe("abc");
    expect(names(takeBack([d], [a, b, c], []))).toBe("abcd");
  });
  it("gives an entry its old words back, and leaves the others alone", () => {
    const renamed = { ...b, name: "B" };
    const later = { ...c, name: "C" };
    expect(names(takeBack([a, renamed, later], [a, b, c], [a, renamed, c]))).toBe("abC");
  });
  it("does nothing about an entry that has been deleted since", () => {
    expect(names(takeBack([a], [a, b], [a, { ...b, name: "B" }]))).toBe("a");
    expect(names(takeBack([b], [b], [a, b]))).toBe("b");
  });
});

describe("palettes from the classic design", () => {
  const [a, b] = [saved("a", "Lido", ["#000000", "#ffffff"]), saved("b", "Harbour", ["#112233", "#445566"])];
  const none = new Set<string>();
  const brief = (list: Saved[]) => list.map((entry) => `${entry.name}${entry.tags.length ? ` (${entry.tags})` : ""}`);
  it("come on top, in their order", () => {
    expect(brief(addClassic([swim], [a, b], none, id))).toEqual(["Lido", "Harbour", "Night swim (Client,summer)"]);
  });
  it("take their new name and keep the tags they got here", () => {
    const mine = [swim, { ...a, tags: ["print"] }, b];
    expect(brief(addClassic(mine, [{ ...a, name: "Pool" }], none, id))).toEqual(["Night swim (Client,summer)", "Pool (print)", "Harbour"]);
  });
  it("stand beside the ones that were renamed here as well", () => {
    const list = addClassic([{ ...a, name: "Mine" }], [{ ...a, name: "Pool" }], new Set(["a"]), id);
    expect(brief(list)).toEqual(["Pool", "Mine"]);
    expect(new Set(list.map((entry) => entry.id)).size).toBe(2);
  });
  it("are left out when the same palette is here under the same name", () => {
    expect(addClassic([swim], [{ ...swim, id: "other", tags: [] }], none, id)).toEqual([swim]);
  });
});

describe("the file", () => {
  it("brings back what it holds", () => {
    const { palettes, broken, cut } = unpackLibrary(packLibrary([swim, plain]));
    expect({ broken, cut }).toEqual({ broken: 0, cut: 0 });
    expect(palettes[0]).toEqual({ name: "Night swim", tags: ["Client", "summer"], colors: swim.colors, createdAt: swim.createdAt });
    expect(palettes[1].name).toBe(nameOf(plain));
  });

  it("reads one that was written by hand, and says what it left out", () => {
    const text = JSON.stringify({ palettes: [{ name: "Mine", colors: ["tomato", "rgb(0 0 0)", "nonsense"] }, { name: "One", colors: ["#fff"] }, null, { colors: Array.from({ length: 12 }, () => "#abc") }] });
    const { palettes, broken, cut, unread } = unpackLibrary(text);
    expect(palettes.map((one) => one.colors.length)).toEqual([2, 10]);
    expect(palettes[0].colors).toEqual(["#ff6347", "#000000"]);
    expect({ broken, cut, unread }).toEqual({ broken: 2, cut: 1, unread: 1 });
  });

  it("is told apart from other files", () => {
    expect(unpackLibrary(packLibrary([])).palettes).toEqual([]);
    expect(() => unpackLibrary('{"colors":["#fff"]}')).toThrow();
    expect(() => unpackLibrary("body { color: red }")).toThrow();
  });

  it("adds only what is new", () => {
    const once = mergeLibrary([swim], unpackLibrary(packLibrary([swim, plain])).palettes, id, 99);
    expect({ added: once.added, known: once.known, tagged: once.tagged }).toEqual({ added: 1, known: 1, tagged: 0 });
    expect(once.list.map((one) => one.colors[0])).toEqual([plain.colors[0], swim.colors[0]]);
    const twice = mergeLibrary(once.list, unpackLibrary(packLibrary([swim, plain])).palettes, id, 100);
    expect({ added: twice.added, known: twice.known, total: twice.list.length }).toEqual({ added: 0, known: 2, total: 2 });
  });

  it("joins the tags of a palette that is already there", () => {
    const { list, added, tagged } = mergeLibrary([plain, swim], [{ ...swim, tags: ["summer", "print"] }], id, 1);
    expect({ added, tagged, total: list.length }).toEqual({ added: 0, tagged: 1, total: 2 });
    expect(list[1].tags).toEqual(["Client", "summer", "print"]);
  });
});
