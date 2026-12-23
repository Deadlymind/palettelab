// The one palette of the site. Every page wears it, so it lives outside of React: the same colours,
// the same Undo, wherever somebody goes.
import { useSyncExternalStore } from "react";
import { edited } from "@/kit/edits";
import { back, begin, change, forward, type Timeline } from "@/kit/history";
import { HARMONIES, type HarmonyId } from "@/lib/color/harmony";
import { DEFAULT_PALETTE } from "@/lib/site";
import { classicPalette } from "./classic";
import { CLASSIC_PALETTE, DEVICE_KEY, opening, paint, TAB_KEY } from "./paint";
import { cleanColors, noteRecent, readRecent, type Recent, samePalette } from "./recent";
import { encodePalette } from "./share";
import { shelf } from "./shelf";
import { colorsOf, insert, move, newId, recolor, regenerate, remove, type Swatch, type Work, workOf } from "./work";

const RECENT_KEY = "palettelab:recent:v1";

const STEPS = 100;
const NO_RECENT: Recent[] = [];

export type Palette = {
  swatches: readonly Swatch[];
  colors: readonly string[];
  title: string;
  locks: ReadonlySet<string>;
  mode: HarmonyId;
  canUndo: boolean;
  canRedo: boolean;
  /** True when this browser does not store anything. */
  refused: boolean;
};

const standard = workOf(DEFAULT_PALETTE);
let line: Timeline<Work> = begin(standard);
let locks: ReadonlySet<string> = new Set();
let mode: HarmonyId = "random";
let refused = false;
let opened = false;
let turns = 0;
let inAddress = false;
/** The palette whose place another one took, until somebody has been told. */
let replaced: { mine: Work; by: Arrival } | null = null;
/** The place in the strip that this tab is working on. */
let own: string | null = null;
let addressTimer: ReturnType<typeof setTimeout> | undefined;

const snapshot = (): Palette => ({
  swatches: line.now.swatches,
  colors: colorsOf(line.now),
  title: line.now.title,
  locks,
  mode,
  canUndo: line.past.length > 0,
  canRedo: line.future.length > 0,
  refused,
});
const STANDARD = snapshot();
let shown = STANDARD;

const listeners = new Set<() => void>();
export const recent = shelf(RECENT_KEY, readRecent, NO_RECENT);

/** Where a palette in the address comes from: somebody's link, or the classic design, which writes its palette there as well. */
export type Arrival = "link" | "classic";
type Details = { colors: string[]; title: string; locks: number[]; mode?: HarmonyId };
function readDetails(raw: string | null): Details | null {
  try {
    const data = JSON.parse(raw ?? "null") as Partial<Details> | null;
    const colors = cleanColors(data?.colors);
    if (!data || !colors) return null;
    return {
      colors,
      title: typeof data.title === "string" ? data.title.slice(0, 80) : "",
      locks: Array.isArray(data.locks) ? data.locks.filter((at) => Number.isInteger(at)) : [],
      mode: HARMONIES.find(({ id }) => id === data.mode)?.id,
    };
  } catch {
    return null;
  }
}

const stored = (storage: () => Storage, key: string): string | null => {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
};

/** Reads what the visitor had, once, as soon as somebody asks in the browser. */
function open(): void {
  if (opened || typeof window === "undefined") return;
  opened = true;
  const tab = stored(() => sessionStorage, TAB_KEY);
  const device = stored(() => localStorage, DEVICE_KEY);
  const classic = stored(() => localStorage, CLASSIC_PALETTE);
  const details = [readDetails(tab), readDetails(device)];
  mode = details.map((entry) => entry?.mode).find(Boolean) ?? "random";
  const dressed = (colors: readonly string[]): Work => {
    const known = details.find((entry) => entry && samePalette(entry.colors, colors));
    const work = workOf(colors, known?.title);
    const held = work.swatches.filter((_, at) => known?.locks.includes(at)).map(({ id }) => id);
    if (held.length) locks = new Set([...locks, ...held]);
    return work;
  };
  const colors = opening(window.location.hash, tab, device, classic);
  if (colors) line = begin(dressed(colors));
  // A link takes the place of the palette somebody was working on. That one is a single Undo away.
  const before = opening("", tab, device, classic);
  if (colors && before && !samePalette(before, colors)) {
    replaced = { mine: dressed(before), by: samePalette(classicPalette() ?? [], colors) ? "classic" : "link" };
    line = { ...line, past: [replaced.mine] };
  }
  shown = snapshot();
}

/** Puts the colours on the page. With `from` they slide over the ones that were there. */
function wear(from?: readonly string[]): void {
  const root = document.documentElement;
  const set = (values: Record<string, string>) => {
    for (const name of Object.keys(values)) root.style.setProperty(name, values[name]);
  };
  set(paint(shown.colors));
  if (!from) return;
  const old = paint(from);
  for (let i = 0; i < 10; i++) set({ [`--p${i}`]: old[`--c${i}`], [`--j${i}`]: old[`--i${i}`] });
  turns += 1;
  // Two names for one movement: a change of the name starts it again, also in the middle.
  root.dataset.turn = turns % 2 ? "a" : "b";
}

function writeAddress(): void {
  clearTimeout(addressTimer);
  // A moment after the last change: browsers allow only so many changes of the address in ten seconds.
  addressTimer = setTimeout(() => {
    const hash = encodePalette(shown.colors);
    try {
      if (inAddress && window.location.hash !== hash) window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${hash}`);
      keepTab();
    } catch {
      // Refused for now. The palette is stored, and the next change tries again.
    }
  }, 250);
}

function details(): Details {
  return { colors: [...shown.colors], title: shown.title, locks: shown.swatches.flatMap(({ id }, at) => (locks.has(id) ? [at] : [])), mode };
}
const keepTab = () => sessionStorage.setItem(TAB_KEY, JSON.stringify({ ...details(), hash: window.location.hash }));

function publish(from?: readonly string[]): void {
  shown = snapshot();
  try {
    keepTab();
    localStorage.setItem(DEVICE_KEY, JSON.stringify(details()));
    refused = false;
  } catch {
    refused = true;
  }
  if (shown.refused !== refused) shown = snapshot();
  wear(from);
  if (inAddress) writeAddress();
  for (const listener of listeners) listener();
}

const work = (): Work => {
  open();
  return line.now;
};
const freshId = (): string => `${Date.now().toString(36)}${newId()}${Math.random().toString(36).slice(2, 6)}`;

type How = { label?: string; /** A whole new palette rather than work on this one. */ fresh?: boolean };
function commit(next: Work, { label, fresh = false }: How = {}): boolean {
  if (next === line.now) return false;
  const from = shown.colors;
  const to = colorsOf(next);
  line = change(line, next, Date.now(), label, STEPS);
  if (!samePalette(from, to)) {
    const noted = noteRecent(recent.get(), { from, to, how: fresh ? "new" : "edit", own, at: Date.now(), id: freshId });
    own = noted.own;
    recent.set(noted.list);
  }
  publish(fresh ? from : undefined);
  edited();
  return true;
}

function step(next: Timeline<Work>): void {
  if (next === line) return;
  const from = shown.colors;
  line = next;
  publish(from.length === next.now.swatches.length ? from : undefined);
  edited();
}

/** All that can be done to the palette. Each says whether anything changed. */
export const palette = {
  get(): Palette {
    open();
    return shown;
  },
  /** New colours for every place that is not locked. */
  generate() {
    const now = work();
    return now.swatches.every(({ id }) => locks.has(id)) ? false : commit(regenerate(now, locks, mode), { fresh: true });
  },
  /** Another palette in place of this one: from the library, a picture, a file. The same colours once more keep their locks, and their name unless they bring one. */
  replace(colors: readonly string[], title = "") {
    const now = work();
    if (!samePalette(colorsOf(now), colors)) return commit(workOf(colors, title), { fresh: true });
    return commit(!title || title === now.title ? now : { ...now, title });
  },
  recolor: (id: string, hex: string, label?: string) => commit(recolor(work(), id, hex), { label }),
  insert: (at: number) => commit(insert(work(), at, mode)),
  remove: (id: string) => commit(remove(work(), id)),
  move: (from: number, to: number) => commit(move(work(), from, to)),
  rename(title: string) {
    const now = work();
    return commit(now.title === title ? now : { ...now, title }, { label: "title" });
  },
  undo() {
    open();
    step(back(line));
  },
  redo() {
    open();
    step(forward(line));
  },
  toggleLock(id: string) {
    open();
    const next = new Set(locks);
    if (!next.delete(id)) next.add(id);
    locks = next;
    publish();
  },
  unlockAll() {
    open();
    locks = new Set();
    publish();
  },
  setMode(next: HarmonyId) {
    open();
    mode = next;
    publish();
  },
};

const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
/** The palette as it is now. The first render still shows the standard one, like the page that was sent. */
export const usePalette = (): Palette => useSyncExternalStore(listen, palette.get, () => STANDARD);

/**
 * While the workspace is open, its address is always a link to the palette on screen. `arrived` hears
 * of palettes that came with an address, and gets the way back to the one before.
 */
export function followAddress(arrived: (back: () => void, by: Arrival) => void): () => void {
  open();
  inAddress = true;
  // An address that ends in something else, such as "#main", waits for the first change.
  if (!window.location.hash || /[#&]p=/.test(window.location.hash)) writeAddress();
  const tell = (mine: Work, by: Arrival) => arrived(() => void commit(mine, { fresh: true }), by);
  if (replaced) tell(replaced.mine, replaced.by);
  replaced = null;
  const hear = () => {
    const linked = opening(window.location.hash, null, null, null);
    if (!linked || samePalette(linked, shown.colors)) return;
    const mine = line.now;
    palette.replace(linked);
    tell(mine, "link");
  };
  window.addEventListener("hashchange", hear);
  return () => {
    inAddress = false;
    clearTimeout(addressTimer);
    window.removeEventListener("hashchange", hear);
  };
}

/**
 * On the way to the classic design, which opens the palette in the address and keeps it as its own. One that
 * is open there already would be lost like that, so then the address goes without. `stays` is true when the
 * classic design opens in a tab beside this one.
 */
export function leaveForClassic(stays: boolean): void {
  const there = classicPalette();
  if (!inAddress || !there || samePalette(there, shown.colors)) return;
  clearTimeout(addressTimer);
  window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
  if (stays) writeAddress();
}

/** Once the page is awake: the colours are put on again, for browsers that held the first script back. */
export function dressPage(): void {
  open();
  wear();
}

/** Forgets the palette, its history and the strip, and starts over. Gives back the way to undo that. */
export function forgetWork(): () => void {
  open();
  const before = { line, locks, mode, own, strip: recent.get() };
  const begun = (state: Omit<typeof before, "strip">) => {
    const from = shown.colors;
    ({ line, locks, mode, own } = state);
    publish(from);
    edited();
  };
  begun({ line: begin(workOf(DEFAULT_PALETTE)), locks: new Set(), mode: "random", own: null });
  recent.set(NO_RECENT);
  // Written by the step above, and not wanted here: the browser keeps nothing until the next change.
  try {
    for (const key of [DEVICE_KEY, RECENT_KEY]) localStorage.removeItem(key);
    sessionStorage.removeItem(TAB_KEY);
  } catch {
    // A browser that keeps nothing has nothing to forget.
  }
  return () => {
    begun(before);
    recent.set(before.strip);
  };
}
