"use client";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { eyes } from "@/lib/bench/state";
import { readableOn } from "@/lib/color/contrast";
import { lookAlikes, simulate, VISIONS } from "@/lib/color/cvd";
import { colorName } from "@/lib/color/names";
import { usePalette } from "@/lib/palette/store";
import { together } from "@/lib/words";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";

/** Five pairs of eyes. The chosen one also looks at the columns above, and at the preview. */
export function VisionDrawer() {
  useLocale();
  const { swatches, colors } = usePalette();
  const chosen = eyes.use();
  return (
    <Drawer title="Colour-blindness simulation" about="Choose a row to see the columns above, and the preview, with these eyes.">
      <fieldset className="visions">
        <legend className="unseen">{t("Simulate colour vision")}</legend>
        {VISIONS.map(({ id, label, description }) => {
          const alike = lookAlikes(colors, id);
          return (
            <label key={id} className="vision">
              <input type="radio" className="unseen" name="vision" checked={chosen === id} onChange={() => eyes.set(id)} />
              <span className="vision-words">
                <strong>{t(label)}</strong>
                <span className="quiet">{t(description)}</span>
              </span>
              <span className="vision-colours" translate="no">
                {swatches.map((swatch) => {
                  const seen = simulate(swatch.hex, id);
                  return (
                    <span key={swatch.id} className="hex" style={{ background: seen, color: readableOn(seen) } as CSSProperties} title={t("{original} appears as {simulated}", { original: swatch.hex.toUpperCase(), simulated: seen.toUpperCase() })}>
                      {seen.slice(1).toUpperCase()}
                    </span>
                  );
                })}
              </span>
              <span className="vision-alike">
                {alike.length ? (
                  <>
                    <strong>{t("Hard to tell apart:")}</strong> <span data-user-content="">{alike.map(([one, other]) => together([colorName(colors[one]), colorName(colors[other])])).join("; ")}</span>
                  </>
                ) : (
                  t("All colours stay distinguishable.")
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="quiet vision-note">The simulation uses the model of Machado, Oliveira and Fernandes (2009) for full colour vision deficiency. It is an approximation and no medical tool. Where two colours look alike, add a label, an icon or a pattern.</p>
    </Drawer>
  );
}

/** The same choice as a list, for drawers that have little room. */
export function EyesSelect() {
  const chosen = eyes.use();
  return (
    <select className="entry eyes-select" aria-label={t("Simulate colour vision")} value={chosen} onChange={(event) => eyes.set(VISIONS.find(({ id }) => id === event.target.value)?.id ?? "normal")}>
      {VISIONS.map(({ id, label }) => (
        <option key={id} value={id}>
          {t(label)}
        </option>
      ))}
    </select>
  );
}
