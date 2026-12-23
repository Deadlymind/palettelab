import { CLASSIC_PALETTE, DEVICE_KEY, dress, opening, paint, TAB_KEY } from "@/lib/palette/paint";
import { DEFAULT_PALETTE } from "@/lib/site";

const standard = Object.entries(paint(DEFAULT_PALETTE))
  .map(([name, value]) => `${name}:${value}`)
  .join(";");

/**
 * The colours of the page, before anything is painted: the standard palette as a style, and a small
 * script that puts on the visitor's own one. The three functions are printed as text and need nothing else.
 */
export function Dress() {
  const script = `(${dress.toString()})(${paint.toString()},${opening.toString()},${[TAB_KEY, DEVICE_KEY, CLASSIC_PALETTE].map((key) => JSON.stringify(key)).join()})`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `:root{${standard}}` }} />
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
  );
}
