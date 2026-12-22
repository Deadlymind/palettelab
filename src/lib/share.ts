import { MAX_COLORS, MIN_COLORS } from "./color/harmony";
import { normalizeHex } from "./color/convert";

/**
 * Palettes are shared in the URL fragment (`#p=264653-2a9d8f-e9c46a`). Browsers
 * never send the fragment to a server, so a shared link reveals nothing to the host.
 */
export function encodePalette(colors: string[]): string {
  return `p=${colors.map((c) => c.slice(1)).join("-")}`;
}

export function decodePalette(hash: string): string[] | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const raw = params.get("p");
  if (!raw) return null;
  const colors = raw
    .split(/[-,]/)
    .map((part) => normalizeHex(part))
    .filter((c): c is string => c !== null)
    .slice(0, MAX_COLORS);
  return colors.length >= MIN_COLORS ? colors : null;
}

export function shareUrl(colors: string[], language = "en"): string {
  const { origin, pathname } = window.location;
  const query = language === "en" ? "" : `?lang=${encodeURIComponent(language)}`;
  return `${origin}${pathname}${query}#${encodePalette(colors)}`;
}
