import { beforeEach, describe, expect, it, vi } from "vitest";

// A browser as far as the library needs one. Each test opens the page again.
let kept = new Map<string, string>();
let full = "";
let hear: ((event: { key: string }) => void)[] = [];
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem(key: string, value: string) {
    if (key === full) throw new Error("QuotaExceededError");
    kept.set(key, value);
  },
  removeItem: (key: string) => void kept.delete(key),
};
async function load() {
  vi.resetModules();
  hear = [];
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", { localStorage: storage, addEventListener: (_kind: string, listener: (typeof hear)[number]) => hear.push(listener), removeEventListener: () => undefined });
  return (await import("./saved")).library;
}

const [CLASSIC, OWN] = ["palettelab:saved:v1", "palettelab:library:v1"];
/** The way the classic design writes a palette: it knows no tags. */
const palette = (id: string, name: string, colors = ["#112233", "#445566"]) => ({ id, name, colors, createdAt: 1_700_000_000_000 });
const inClassic = (...list: object[]) => kept.set(CLASSIC, JSON.stringify(list));
const names = (list: { name: string }[]) => list.map(({ name }) => name).join();

beforeEach(() => {
  kept = new Map();
  full = "";
  return () => vi.unstubAllGlobals();
});

describe("what was saved in the classic design", () => {
  it("is here from the first look, and stays there letter by letter", async () => {
    inClassic(palette("a", "Lido"), palette("b", "Harbour"));
    const there = kept.get(CLASSIC);
    const library = await load();
    expect(names(library.get())).toBe("Lido,Harbour");
    library.change("a", "Pool", ["summer"]);
    library.remove("b");
    expect(names(library.get())).toBe("Pool");
    expect(kept.get(CLASSIC)).toBe(there);
  });

  it("does not come back after it was deleted here", async () => {
    inClassic(palette("a", "Lido"), palette("b", "Harbour"));
    (await load()).remove("a");
    expect(names((await load()).get())).toBe("Harbour");
    // Another palette is saved over there, and the whole list is written anew.
    inClassic(palette("c", "Kiosk", ["#000000", "#ffffff"]), palette("a", "Lido"), palette("b", "Harbour"));
    expect(names((await load()).get())).toBe("Kiosk,Harbour");
  });

  it("brings a new name along, but not over one that was given here", async () => {
    inClassic(palette("a", "Lido"), palette("b", "Harbour"));
    (await load()).change("a", "Mine", ["print"]);
    inClassic(palette("a", "Pool"), palette("b", "Pier"));
    const list = (await load()).get();
    expect(names(list)).toBe("Pool,Mine,Pier");
    expect(list[1].tags).toEqual(["print"]);
  });

  it("is heard of from another tab", async () => {
    const library = await load();
    expect(library.get()).toEqual([]);
    inClassic(palette("a", "Lido"));
    for (const listener of hear) listener({ key: CLASSIC });
    expect(names(library.get())).toBe("Lido");
  });

  it("is tried again when this browser had no room for it", async () => {
    inClassic(palette("a", "Lido"));
    full = OWN;
    expect(names((await load()).get())).toBe("Lido");
    full = "";
    expect(kept.has(OWN)).toBe(false);
    expect(names((await load()).get())).toBe("Lido");
    expect(kept.has(OWN)).toBe(true);
  });
});
