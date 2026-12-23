// The palette that is open in the classic design, offered in the generator when it has changed over there.
import { fromClassic, useClassicWork } from "@/kit";
import { classicPalette } from "@/lib/palette/classic";
import { samePalette } from "@/lib/palette/recent";
import { palette, recent } from "@/lib/palette/store";

const NAME = "palette";

/** Null for none, and for one that has been on screen here: it comes along as the first palette, or in the address. */
function read(): string | null {
  const there = classicPalette();
  if (!there) return null;
  const text = there.join("-");
  if (![palette.get(), ...recent.get()].some(({ colors }) => samePalette(colors, there))) return text;
  fromClassic(NAME, [text], String).taken();
  return null;
}

export function useClassicPalette(): void {
  useClassicWork(NAME, { ready: true, empty: false, read, open: (text) => void palette.replace(text.split("-")) });
}
