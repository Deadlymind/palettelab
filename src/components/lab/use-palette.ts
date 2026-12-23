"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { hexToOklch, mix, oklchToHex } from "@/lib/color/convert";
import { generatePalette, MAX_COLORS, MIN_COLORS, type HarmonyId } from "@/lib/color/harmony";
import { decodePalette, encodePalette } from "@/lib/share";
import { DEFAULT_PALETTE } from "@/lib/site";
import { loadCurrent, storeCurrent } from "@/lib/storage";

export type Swatch = { id: string; hex: string };

const HISTORY_LIMIT = 100;
/** Edits with the same key that arrive within this window collapse into one undo step. */
const COALESCE_MS = 1200;

let seq = 0;
const newId = () => `s${++seq}`;
const toSwatches = (colors: string[]): Swatch[] => colors.map((hex) => ({ id: newId(), hex }));

type History = { past: Swatch[][]; present: Swatch[]; future: Swatch[][]; key: string | null; at: number };

type Action =
  | { type: "set"; next: Swatch[]; key?: string; at: number }
  | { type: "undo" }
  | { type: "redo" };

const same = (a: Swatch[], b: Swatch[]) => a.length === b.length && a.every((s, i) => s.id === b[i].id && s.hex === b[i].hex);

function reducer(state: History, action: Action): History {
  switch (action.type) {
    case "set": {
      if (same(state.present, action.next)) return state;
      if (action.key && action.key === state.key && action.at - state.at < COALESCE_MS) {
        return { ...state, present: action.next, future: [], at: action.at };
      }
      return {
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present: action.next,
        future: [],
        key: action.key ?? null,
        at: action.at,
      };
    }
    case "undo": {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future], key: null, at: 0 };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      const [next, ...rest] = state.future;
      return { past: [...state.past, state.present], present: next, future: rest, key: null, at: 0 };
    }
  }
}

function initialState(): History {
  const shared = decodePalette(window.location.hash);
  const stored = loadCurrent();
  // A shared link replaces the palette that was being worked on: keep that one a single Undo away.
  const past = shared && stored && shared.join() !== stored.join() ? [toSwatches(stored)] : [];
  return { past, present: toSwatches(shared ?? stored ?? DEFAULT_PALETTE), future: [], key: null, at: 0 };
}

/**
 * Palette state with undo/redo. The palette is mirrored to the URL fragment
 * (so the address bar is always a shareable link) and to localStorage.
 * Must only be used after hydration, because it reads `window` on first render.
 */
export function usePalette() {
  const [history, dispatch] = useReducer(reducer, undefined, initialState);
  const [locked, setLocked] = useState<ReadonlySet<string>>(() => new Set());
  const swatches = history.present;
  const colors = useMemo(() => swatches.map((s) => s.hex), [swatches]);

  const latest = useRef(swatches);
  useEffect(() => {
    latest.current = swatches;
  }, [swatches]);

  const opened = useRef(colors);
  useEffect(() => {
    storeCurrent(colors);
    // The address is updated a moment after the last change, not on every frame of a drag: browsers allow
    // only so many address changes in ten seconds, and Safari and Firefox throw past that.
    const timer = window.setTimeout(() => {
      // An address that names a place on the page keeps it until there is a change, so the button takes it along to the other design.
      if (colors === opened.current && /^#(?!p=)./.test(window.location.hash)) return;
      const hash = `#${encodePalette(colors)}`;
      try {
        if (window.location.hash !== hash) {
          window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}${hash}`);
        }
      } catch {
        // Rate-limited by the browser. The palette itself is already stored.
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [colors]);

  const set = useCallback((next: Swatch[], key?: string) => dispatch({ type: "set", next, key, at: Date.now() }), []);

  // A palette pasted into the address bar (or a link opened in the same tab) replaces the current one.
  useEffect(() => {
    const onHashChange = () => {
      const incoming = decodePalette(window.location.hash);
      if (!incoming) return;
      const current = latest.current;
      if (incoming.length === current.length && incoming.every((c, i) => c === current[i].hex)) return;
      set(toSwatches(incoming));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [set]);

  const generate = useCallback(
    (mode: HarmonyId) => {
      const current = latest.current;
      const next = generatePalette(
        mode,
        current.map((s) => ({ hex: s.hex, locked: locked.has(s.id) })),
      );
      set(current.map((s, i) => ({ id: s.id, hex: next[i] })));
    },
    [locked, set],
  );

  const setColor = useCallback(
    (id: string, hex: string, key?: string) => {
      set(
        latest.current.map((s) => (s.id === id ? { ...s, hex } : s)),
        key,
      );
    },
    [set],
  );

  /** Inserts a colour after `index` (or at the end): a blend of its neighbours, or a variation of the last colour. */
  const add = useCallback(
    (index?: number) => {
      const current = latest.current;
      if (current.length >= MAX_COLORS) return false;
      const at = index === undefined ? current.length - 1 : index;
      const here = current[at];
      const after = current[at + 1];
      let hex: string;
      if (after) {
        hex = mix(here.hex, after.hex, 0.5);
      } else {
        const c = hexToOklch(here.hex);
        hex = oklchToHex({ l: c.l > 0.55 ? c.l - 0.16 : c.l + 0.16, c: c.c, h: c.h + 24 });
      }
      const next = [...current];
      next.splice(at + 1, 0, { id: newId(), hex });
      set(next);
      return true;
    },
    [set],
  );

  const remove = useCallback(
    (id: string) => {
      const current = latest.current;
      if (current.length <= MIN_COLORS) return false;
      set(current.filter((s) => s.id !== id));
      setLocked((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      return true;
    },
    [set],
  );

  const move = useCallback(
    (from: number, to: number, key?: string) => {
      const current = latest.current;
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) return;
      const next = [...current];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      // Keep the ref in step so a fast drag does not compute against a stale order.
      latest.current = next;
      set(next, key);
    },
    [set],
  );

  const toggleLock = useCallback((id: string) => {
    setLocked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /** Replaces the whole palette (saved palette, image extraction, scale…). Locks are cleared. */
  const replaceAll = useCallback(
    (next: string[]) => {
      set(toSwatches(next.slice(0, MAX_COLORS)));
      setLocked(new Set());
    },
    [set],
  );

  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  return {
    swatches,
    colors,
    locked,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    generate,
    setColor,
    add,
    remove,
    move,
    toggleLock,
    replaceAll,
    undo,
    redo,
  };
}

export type PaletteApi = ReturnType<typeof usePalette>;
