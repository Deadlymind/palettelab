import { useId } from "react";
import { t } from "@/i18n";
import { FORMATS, type FormatId } from "@/lib/color/export";

/** Everything a palette can become, as a list to choose from. */
export function FormatList({ value, onPick }: { value: FormatId; onPick: (id: FormatId) => void }) {
  const group = useId();
  return (
    <fieldset className="formats">
      <legend className="unseen">Format</legend>
      {FORMATS.map(({ id, label }) => (
        <label key={id}>
          <input type="radio" className="unseen" name={group} checked={id === value} onChange={() => onPick(id)} />
          {t(label)}
        </label>
      ))}
    </fieldset>
  );
}
