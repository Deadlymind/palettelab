"use client";
import type { CSSProperties } from "react";
import { plural } from "@/i18n";
import { lookAlikes, simulate, VISIONS } from "@/lib/color/cvd";
import { colorName } from "@/lib/color/names";
import { paint } from "@/lib/palette/paint";
import { usePalette } from "@/lib/palette/store";
import { together } from "@/lib/words";
import { useLocale } from "@/use-locale";

/** How many pairs of look-alikes are named in a row. */
const SHOWN = 3;

/** The same columns four times, as other eyes see them. The name of each kind is set across its row. */
export function Eyes() {
  useLocale();
  const { colors } = usePalette();
  return (
    <section className="eyes" aria-labelledby="eyes-title">
      <div className="eyes-head">
        <h2 id="eyes-title">The same page, seen with other eyes</h2>
        <p>Some people have no cones for red, green or blue light. Each row shows this palette as they see it, and names the colours that become hard to tell apart.</p>
      </div>
      {VISIONS.filter(({ id }) => id !== "normal").map(({ id, label, description }) => {
        const pairs = lookAlikes(colors, id);
        return (
          <div key={id} className="eye field" style={paint(colors.map((hex) => simulate(hex, id))) as CSSProperties}>
            <h3 className="across">
              <span>{label}</span>
            </h3>
            <div className="plate eye-words">
              <p>{description}</p>
              {pairs.length ? (
                <>
                  <p className="eye-alike">
                    <strong>Hard to tell apart:</strong>
                  </p>
                  <ul>
                    {pairs.slice(0, SHOWN).map(([one, other]) => (
                      <li key={`${one}-${other}`}>
                        <span aria-hidden="true" style={{ background: `linear-gradient(90deg, ${colors[one]} 50%, ${colors[other]} 50%)` }} />
                        <span data-user-content="">{together([colorName(colors[one]), colorName(colors[other])])}</span>
                      </li>
                    ))}
                  </ul>
                  {pairs.length > SHOWN ? <p>{plural(pairs.length - SHOWN, "and {count} more pair", "and {count} more pairs")}</p> : null}
                </>
              ) : (
                <p className="eye-alike">
                  <strong>All colours stay distinguishable.</strong>
                </p>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
