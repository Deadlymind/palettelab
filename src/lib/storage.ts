import { useSyncExternalStore } from "react";
import { normalizeHex } from "./color/convert";
import { MAX_COLORS, MIN_COLORS } from "./color/harmony";

export type SavedPalette = { id: string; name: string; colors: string[]; createdAt: number };

const SAVED_KEY = "palettelab:saved:v1";
const CURRENT_KEY = "palettelab:current:v1";
const EMPTY: SavedPalette[] = [];

const listeners = new Set<() => void>();
let cacheRaw: string | null | undefined;
let cache: SavedPalette[] = EMPTY;

function cleanColors(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  const colors = input
    .map((c) => (typeof c === "string" ? normalizeHex(c) : null))
    .filter((c): c is string => c !== null)
    .slice(0, MAX_COLORS);
  return colors.length >= MIN_COLORS ? colors : null;
}

function read(): SavedPalette[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVED_KEY);
  } catch {
    return cache;
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  cache = EMPTY;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cache = parsed.flatMap((p): SavedPalette[] => {
          if (!p || typeof p !== "object") return [];
          const item = p as Record<string, unknown>;
          const colors = cleanColors(item.colors);
          if (!colors || typeof item.id !== "string") return [];
          return [
            {
              id: item.id,
              // Empty names use a localized fallback at display time.
              name: typeof item.name === "string" ? item.name.slice(0, 80) : "",
              colors,
              createdAt: typeof item.createdAt === "number" ? item.createdAt : 0,
            },
          ];
        });
      }
    } catch {
      cache = EMPTY;
    }
  }
  return cache;
}

function write(next: SavedPalette[]): boolean {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === SAVED_KEY || e.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Saved palettes from `localStorage`, kept in sync across tabs. */
export function useSavedPalettes(): SavedPalette[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function savePalette(name: string, colors: string[]): boolean {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const entry: SavedPalette = { id, name: name.trim().slice(0, 80), colors, createdAt: Date.now() };
  return write([entry, ...read()]);
}

export function renamePalette(id: string, name: string): boolean {
  return write(read().map((p) => (p.id === id ? { ...p, name: name.trim().slice(0, 80) } : p)));
}

export function deletePalette(id: string): boolean {
  return write(read().filter((p) => p.id !== id));
}

/** The palette being worked on is remembered so a reload or a later visit picks it up again. */
export function loadCurrent(): string[] | null {
  try {
    const raw = window.localStorage.getItem(CURRENT_KEY);
    return raw ? cleanColors(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function storeCurrent(colors: string[]) {
  try {
    window.localStorage.setItem(CURRENT_KEY, JSON.stringify(colors));
  } catch {
    // Storage can be unavailable (private mode, quota); the app works without it.
  }
}
