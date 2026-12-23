/**
 * Palettes are shared in the last part of the address (`#p=264653-2a9d8f-e9c46a`). Browsers never
 * send that part to a server, so a shared link reveals nothing to the host. `opening` in paint.ts reads it.
 */
export const encodePalette = (colors: readonly string[]): string => `#p=${colors.map((hex) => hex.slice(1)).join("-")}`;

/** The address of the generator with this palette. Design and language go along, so the other person sees the same page and reads the same words. */
export function shareUrl(colors: readonly string[], origin: string, language = "en"): string {
  const words = language === "en" ? "" : `&lang=${encodeURIComponent(language)}`;
  return `${origin}/generator/?look=new${words}${encodePalette(colors)}`;
}
