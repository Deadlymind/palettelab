import { useSyncExternalStore } from "react";

export type Shelf<T> = {
  get: () => T;
  /** False when this browser does not store anything. The value then lasts as long as the page. */
  set: (next: T) => boolean;
  use: () => T;
};

/** A value in this browser's storage. All parts of the page see the same one, and so do other tabs. */
export function shelf<T>(key: string, read: (raw: string | null) => T, empty: T): Shelf<T> {
  const listeners = new Set<() => void>();
  let raw: string | null = null;
  let value = empty;
  let refused = false;
  const get = (): T => {
    if (refused || typeof window === "undefined") return value;
    try {
      const now = window.localStorage.getItem(key);
      // The same text gives the same object, or React would render without end.
      if (now !== raw) [raw, value] = [now, read(now)];
    } catch {
      refused = true;
    }
    return value;
  };
  const tell = () => {
    for (const listener of listeners) listener();
  };
  const set = (next: T): boolean => {
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
      refused = false;
      tell();
      return true;
    } catch {
      refused = true;
      value = next;
      tell();
      return false;
    }
  };
  const listen = (listener: () => void) => {
    const other = (event: StorageEvent) => {
      if (event.key === key || event.key === null) listener();
    };
    listeners.add(listener);
    window.addEventListener("storage", other);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", other);
    };
  };
  return { get, set, use: () => useSyncExternalStore(listen, get, () => empty) };
}
