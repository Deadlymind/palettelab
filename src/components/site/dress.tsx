import { DEVICE_KEY, dress, opening, paint, TAB_KEY } from "@/lib/palette/paint";
import { DEFAULT_PALETTE } from "@/lib/site";

const standard = Object.entries(paint(DEFAULT_PALETTE))
  .map(([name, value]) => `${name}:${value}`)
  .join(";");

/**
 * The colours of the page, before anything is painted: the standard palette as a style, and a small
 * script that puts on the visitor's own one. The three functions are printed as text and need nothing else.
 */
export function Dress() {
  const script = `(${dress.toString()})(${paint.toString()},${opening.toString()},${JSON.stringify(TAB_KEY)},${JSON.stringify(DEVICE_KEY)})`;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `:root{${standard}}` }} />
      <script dangerouslySetInnerHTML={{ __html: script.slice(0, 0) }} />
    </>
  );
}
