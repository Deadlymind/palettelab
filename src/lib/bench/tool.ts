// Which drawer of the workspace is open. It stands in the address, so that a link can open it.
import { useSyncExternalStore } from "react";

export const TOOLS = [
  { id: "image", label: "Image" },
  { id: "text", label: "Text" },
  { id: "scale", label: "Scale" },
  { id: "contrast", label: "Contrast" },
  { id: "vision", label: "Vision" },
  { id: "preview", label: "Preview" },
  { id: "roles", label: "Interface" },
  { id: "library", label: "Library" },
] as const;
export type ToolId = (typeof TOOLS)[number]["id"] | "export" | "colour";

const inAddress = (id: string | null): id is ToolId => id === "export" || TOOLS.some((tool) => tool.id === id);

const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};
const listen = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
};

/** The colour that is being mixed. Its drawer belongs to one swatch, so it is not part of the address. */
let mixing: string | null = null;
export const mixedColour = (): string | null => mixing;

const now = (): ToolId | null => {
  if (mixing) return "colour";
  const wanted = new URLSearchParams(window.location.search).get("tab");
  return inAddress(wanted) ? wanted : null;
};
export const useTool = (): ToolId | null => useSyncExternalStore(listen, now, () => null);
export const useMixedColour = (): string | null => useSyncExternalStore(listen, mixedColour, () => null);

/** True when the drawer that shows now rose from nothing, and did not take the place of another one. */
let rose = false;
export const justRose = (): boolean => rose;

export function openTool(id: Exclude<ToolId, "colour"> | null): void {
  rose = now() === null;
  mixing = null;
  const address = new URL(window.location.href);
  if (id) address.searchParams.set("tab", id);
  else address.searchParams.delete("tab");
  try {
    window.history.replaceState(window.history.state, "", address);
  } catch {
    // Browsers refuse more than a hundred changes in half a minute. The next one works again.
  }
  tell();
}

export function mixColour(swatch: string): void {
  const alone = now() === null;
  openTool(null);
  rose = alone;
  mixing = swatch;
  tell();
}
