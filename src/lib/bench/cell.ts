import { useSyncExternalStore } from "react";

export type Cell<T> = { get: () => T; set: (next: T) => void; use: () => T };

/** A value that outlives the part of the page that shows it: a closed drawer opens again as it was. */
export function cell<T>(first: T): Cell<T> {
  let value = first;
  const listeners = new Set<() => void>();
  const listen = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      for (const listener of listeners) listener();
    },
    use: () =>
      useSyncExternalStore(
        listen,
        () => value,
        () => first,
      ),
  };
}
