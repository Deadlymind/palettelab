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
const address = { hash: "", pathname: "/generator/", search: "" };

async function load(hash = "") {
  vi.resetModules();
  address.hash = hash;
  vi.stubGlobal("location", address);
  vi.stubGlobal("localStorage", device);
  vi.stubGlobal("sessionStorage", tab);
  vi.stubGlobal("document", { documentElement: { dataset, style: { setProperty: (name: string, value: string) => style.set(name, value) } } });
  const replaceState = (_state: unknown, _title: string, to: string) => {
    address.hash = new URL(to, "https://example.test").hash;
  };
  vi.stubGlobal("window", { location: address, localStorage: device, sessionStorage: tab, history: { state: null, replaceState }, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  return import("./store");
}

/** The palette that is open in the classic design. */
const CLASSIC = "palettelab:current:v1";
const UNTOUCHED = '["#1f2a44","#5b4fe9","#ff6b5a","#ffc145","#f6f1e7"]';
const MINE = '{"colors":["#112233","#445566"],"title":"Mine","locks":[1]}';
/** Longer than the address waits after a change. */
const aMoment = () => new Promise((done) => setTimeout(done, 300));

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

  it("opens a link, with the palette before it one step back", async () => {
    device.setItem("palettelab:palette:v1", MINE);
    const { palette } = await load("#p=000000-ffffff");
    expect(palette.get().colors).toEqual(["#000000", "#ffffff"]);
    palette.undo();
    expect(palette.get().colors).toEqual(["#112233", "#445566"]);
  });

  it("leads back to the own palette, however much has happened since the link", async () => {
    device.setItem("palettelab:palette:v1", MINE);
    const { followAddress, palette } = await load("#p=000000-ffffff");
    const ways: { back: () => void; by: string }[] = [];
    const leave = followAddress((back, by) => void ways.push({ back, by }));
    palette.generate();
    palette.generate();
    ways[0].back();
    const now = palette.get();
    expect(now.colors).toEqual(["#112233", "#445566"]);
    expect(now.title).toBe("Mine");
    expect(now.locks.has(now.swatches[1].id)).toBe(true);
    leave();
    // Somebody who comes back later hears nothing of it again.
    followAddress((back, by) => void ways.push({ back, by }))();
    expect(ways.map(({ by }) => by)).toEqual(["link"]);
  });

  it("leaves an address alone that ends in something else, until the palette changes", async () => {
    const { followAddress, palette } = await load("#main");
    const leave = followAddress(() => undefined);
    await aMoment();
    expect(address.hash).toBe("#main");
    palette.replace(["#000000", "#ffffff"]);
    await aMoment();
    expect(address.hash).toBe("#p=000000-ffffff");
    leave();
  });

  it("keeps name and locks when somebody chooses the palette that is open already", async () => {
    const { palette } = await load();
    palette.rename("Night swim");
    palette.toggleLock(palette.get().swatches[1].id);
    expect(palette.replace(DEFAULT_PALETTE)).toBe(false);
    expect(palette.get().title).toBe("Night swim");
    expect(palette.get().locks.size).toBe(1);
    // Out of the library it brings a name of its own.
    expect(palette.replace(DEFAULT_PALETTE, "Lido")).toBe(true);
    expect(palette.get().title).toBe("Lido");
    expect(palette.get().locks.size).toBe(1);
  });

  it("makes no step of nothing when every colour is locked", async () => {
    const { palette } = await load();
    for (const { id } of palette.get().swatches) palette.toggleLock(id);
    expect(palette.generate()).toBe(false);
    expect(palette.get().canUndo).toBe(false);
    palette.unlockAll();
    expect(palette.generate()).toBe(true);
    expect(palette.get().canUndo).toBe(true);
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

  it("begins with the palette of the classic design, and writes only to names of its own", async () => {
    device.setItem(CLASSIC, '["#112233","#445566","#778899"]');
    const { followAddress, palette } = await load();
    const heard = vi.fn();
    const leave = followAddress(heard);
    expect(palette.get().colors).toEqual(["#112233", "#445566", "#778899"]);
    palette.generate();
    leave();
    expect(heard.mock.calls).toHaveLength(0);
    expect(device.getItem(CLASSIC)).toBe('["#112233","#445566","#778899"]');
    // From now on this design has its own.
    expect((await load()).palette.get().colors).toEqual(palette.get().colors);
  });

  it("begins with its own standard palette after a mere look at the classic design", async () => {
    device.setItem(CLASSIC, UNTOUCHED);
    const { palette } = await load("#p=1f2a44-5b4fe9-ff6b5a-ffc145-f6f1e7");
    expect(palette.get().colors).toEqual(DEFAULT_PALETTE);
    expect(palette.get().canUndo).toBe(false);
  });

  it("says when a palette comes from the classic design", async () => {
    device.setItem("palettelab:palette:v1", MINE);
    device.setItem(CLASSIC, '["#000000","#ffffff"]');
    const { followAddress, palette } = await load("#p=000000-ffffff");
    const ways: { back: () => void; by: string }[] = [];
    const leave = followAddress((back, by) => void ways.push({ back, by }));
    expect(palette.get().colors).toEqual(["#000000", "#ffffff"]);
    expect(ways.map(({ by }) => by)).toEqual(["classic"]);
    ways[0].back();
    expect(palette.get().title).toBe("Mine");
    leave();
  });

  it("takes its palette along to the classic design, but never over one that is open there", async () => {
    const { followAddress, leaveForClassic, palette } = await load();
    const leave = followAddress(() => undefined);
    palette.replace(["#010203", "#040506"]);
    await aMoment();
    for (const there of [null, UNTOUCHED, '["#010203","#040506"]']) {
      if (there) device.setItem(CLASSIC, there);
      leaveForClassic(false);
      expect(address.hash, String(there)).toBe("#p=010203-040506");
    }
    device.setItem(CLASSIC, '["#000000","#ffffff"]');
    leaveForClassic(false);
    expect(address.hash).toBe("");
    // With the classic design in a tab of its own, this one goes on as before.
    leaveForClassic(true);
    await aMoment();
    expect(address.hash).toBe("#p=010203-040506");
    leave();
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
