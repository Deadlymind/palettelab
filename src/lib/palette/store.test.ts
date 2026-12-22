import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PALETTE } from "@/lib/site";

// A browser as far as the store needs one. Each test opens the page again.
function memory() {
  const kept = new Map<string, string>();
  return {
    kept,
    full: false,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem(key: string, value: string) {
      if (this.full) throw new Error("QuotaExceededError");
      kept.set(key, value);
    },
    removeItem: (key: string) => void kept.delete(key),
  };
}
let device = memory();
let tab = memory();
const style = new Map<string, string>();
const dataset: Record<string, string> = {};

async function load(hash = "") {
  vi.resetModules();
  vi.stubGlobal("location", { hash, pathname: "/generator/", search: "" });
  vi.stubGlobal("localStorage", device);
  vi.stubGlobal("sessionStorage", tab);
  vi.stubGlobal("document", { documentElement: { dataset, style: { setProperty: (name: string, value: string) => style.set(name, value) } } });
  vi.stubGlobal("window", { location: globalThis.location, localStorage: device, sessionStorage: tab, history: { state: null, replaceState: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  return import("./store");
}

beforeEach(() => {
  device = memory();
  tab = memory();
  style.clear();
  return () => vi.unstubAllGlobals();
});

describe("the palette of the site", () => {
  it("begins with the standard one", async () => {
    const { palette } = await load();
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
    expect(palette.get().canUndo).toBe(false);
  });

  it("generates, undoes and redoes, and paints the page each time", async () => {
    const { palette } = await load();
    palette.generate();
    const made = palette.get().colors;
    expect(made).not.toEqual(DEFAULT_PALETTE);
    expect(style.get("--c0")).toBe(made[0]);
    expect(style.get("--p0")).toBe(DEFAULT_PALETTE[0]);
    palette.undo();
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
    expect(style.get("--c0")).toBe(DEFAULT_PALETTE[0]);
    palette.redo();
    expect(palette.get().colors).toEqual(made);
  });

  it("keeps locked colours", async () => {
    const { palette } = await load();
    const [first, , third] = palette.get().swatches;
    palette.toggleLock(first.id);
    palette.toggleLock(third.id);
    for (let i = 0; i < 20; i++) palette.generate();
    expect(palette.get().colors[0]).toBe(DEFAULT_PALETTE[0]);
    expect(palette.get().colors[2]).toBe(DEFAULT_PALETTE[2]);
    expect(palette.get().colors[1]).not.toBe(DEFAULT_PALETTE[1]);
  });

  it("finds palette, name, locks and harmony again after a reload", async () => {
    const first = await load();
    first.palette.setMode("triadic");
    first.palette.generate();
    first.palette.rename("Night swim");
    first.palette.toggleLock(first.palette.get().swatches[1].id);
    const { colors } = first.palette.get();
    const second = await load();
    const now = second.palette.get();
    expect(now.colors).toEqual(colors);
    expect(now.title).toBe("Night swim");
    expect(now.mode).toBe("triadic");
    expect(now.locks.has(now.swatches[1].id)).toBe(true);
    expect(now.locks.size).toBe(1);
  });

  it("reads what the first version of the app stored", async () => {
    device.setItem("palettelab:current:v1", '["#112233","#445566","#778899"]');
    const { palette } = await load();
    expect(palette.get().colors).toEqual(["#112233", "#445566", "#778899"]);
  });

  it("opens a link, with the palette before it one step back", async () => {
    device.setItem("palettelab:current:v1", '["#112233","#445566"]');
    const { palette } = await load("#p=000000-ffffff");
    expect(palette.get().colors).toEqual(["#000000", "#ffffff"]);
    palette.undo();
    expect(palette.get().colors).toEqual(["#112233", "#445566"]);
  });

  it("leads back to the own palette, however much has happened since the link", async () => {
    device.setItem("palettelab:current:v1", '["#112233","#445566"]');
    device.setItem("palettelab:details:v1", '{"colors":["#112233","#445566"],"title":"Mine","locks":[1]}');
    const { followAddress, palette } = await load("#p=000000-ffffff");
    const ways: (() => void)[] = [];
    const leave = followAddress((back) => void ways.push(back));
    palette.generate();
    palette.generate();
    ways[0]();
    const now = palette.get();
    expect(now.colors).toEqual(["#112233", "#445566"]);
    expect(now.title).toBe("Mine");
    expect(now.locks.has(now.swatches[1].id)).toBe(true);
    leave();
    // Somebody who comes back later hears nothing of it again.
    followAddress((back) => void ways.push(back))();
    expect(ways).toHaveLength(1);
  });

  it("keeps the palette of each tab apart", async () => {
    const one = await load();
    one.palette.replace(["#111111", "#222222"]);
    const tabOne = tab;
    tab = memory();
    const two = await load();
    two.palette.replace(["#333333", "#444444"]);
    tab = tabOne;
    expect((await load()).palette.get().colors).toEqual(["#111111", "#222222"]);
  });

  it("takes back a drag as one step, and does not fill the strip with it", async () => {
    const { palette, recent } = await load();
    const { id } = palette.get().swatches[0];
    for (let i = 0; i < 30; i++) palette.recolor(id, `#0000${(16 + i).toString(16)}`, `color ${id}`);
    expect(palette.get().colors[0]).toBe("#00002d");
    expect(recent.get()).toHaveLength(2);
    palette.undo();
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
  });

  it("says when the browser stores nothing, and works on", async () => {
    device.full = true;
    const { palette, recent } = await load();
    palette.generate();
    expect(palette.get().refused).toBe(true);
    expect(recent.get()).toHaveLength(2);
    palette.undo();
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
  });

  it("forgets everything when asked, and brings it back", async () => {
    const { forgetWork, palette, recent } = await load();
    palette.generate();
    palette.generate();
    const { colors } = palette.get();
    const restore = forgetWork();
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
    expect(palette.get().canUndo).toBe(false);
    expect([...device.kept.keys(), ...tab.kept.keys()]).toEqual([]);
    restore();
    expect(palette.get().colors).toEqual(colors);
    expect(recent.get()).toHaveLength(3);
    palette.undo();
    expect(palette.get().colors).not.toEqual(colors);
  });
});
