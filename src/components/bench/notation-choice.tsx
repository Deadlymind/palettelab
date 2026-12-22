import { useId } from "react";
import type { Notation } from "@/lib/color/convert";

const NOTATIONS: [Notation, string][] = [
  ["hex", "HEX"],
  ["rgb", "RGB"],
  ["hsl", "HSL"],
  ["oklch", "OKLCH"],
];

/** How colours are written in the file. */
export function NotationChoice({ value, onPick }: { value: Notation; onPick: (notation: Notation) => void }) {
  const group = useId();
  return (
    <fieldset className="notation">
      <legend>Colour notation</legend>
      <div className="choices">
        {NOTATIONS.map(([notation, name]) => (
          <label key={notation} translate="no">
            <input type="radio" className="unseen" name={group} checked={value === notation} onChange={() => onPick(notation)} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
