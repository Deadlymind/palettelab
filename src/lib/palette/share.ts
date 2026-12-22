import { normalizeHex } from "@/lib/color/convert";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";

/**
 * Palettes are shared in the last part of the address (`#p=264653-2a9d8f-e9c46a`). Browsers never
 * send that part to a server, so a shared link reveals nothing to the host.
 */
export const encodePalette = (colors: readonly string[]): string => `#p=${colors.map((hex) => hex.slice(1)).join("-")}`;

export function decodePalette(hash: string): string[] | null {
  const list = /[#&]p=([^&]+)/.exec(hash)?.[1];
  if (!list) return null;
  const colors = list
    .split(/[-,]/)
    .map(normalizeHex)
    .filter((hex) => hex !== null)
    .slice(0, MAX_COLORS);
  return colors.length >= MIN_COLORS ? colors : null;
}

/** The address of the generator with this palette. The language goes along, so the other person reads the same words. */
export function shareUrl(colors: readonly string[], origin: string, language = "en"): string {
  const query = language === "en" ? "" : `?lang=${encodeURIComponent(language)}`;
  return `${origin}/generator/${query}${encodePalette(colors)}`;
}
