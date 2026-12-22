"use client";
import { Check, X } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { contrastRatio, formatRatio, WCAG, wcagLevel } from "@/lib/color/contrast";
import { colorName } from "@/lib/color/names";
import { passing, repairPair, weakPair } from "@/lib/color/repair";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";

const TARGET = WCAG.aaNormal;

/** Every colour on every other one, and the weakest link repaired on the spot. */
export function Pairs() {
  const language = useLocale();
  const { swatches, colors } = usePalette();
  /** The ids of the text and the ground somebody clicked. */
  const [picked, setPicked] = useState<readonly [string, string] | null>(null);

  const places = picked?.map((id) => swatches.findIndex((swatch) => swatch.id === id));
  const chosen = places && !places.includes(-1) ? places : weakPair(colors, TARGET);
  const { pass, all } = passing(colors, TARGET);

  return (
    <section className="pairs" aria-labelledby="pairs-title">
      <div className="pairs-head">
        <h2 id="pairs-title">Every pair, tested as text</h2>
        <p>
          {t("{pass} of {all} pairs reach 4.5 to 1, which is what WCAG asks of running text. Choose a pair that fails and PaletteLab finds the nearest colour that passes.", { pass, all })}
        </p>
      </div>
      <ul className="pairs-rows" style={{ "--wide": swatches.length - 1 } as CSSProperties}>
        {swatches.map((ground, row) => (
          <li key={ground.id} style={{ background: ground.hex, color: `var(--i${row})`, "--here": `var(--i${row})` } as CSSProperties}>
            {swatches.map((text, column) => {
              if (column === row) return null;
              const ratio = contrastRatio(text.hex, ground.hex);
              const good = ratio >= TARGET;
              const number = formatRatio(ratio, language);
              return (
                <button
                  key={text.id}
                  type="button"
                  aria-pressed={chosen?.[0] === column && chosen[1] === row}
                  aria-label={t("Text {fg} on background {bg}: {ratio} to 1, {level}", { fg: text.hex.toUpperCase(), bg: ground.hex.toUpperCase(), ratio: number, level: t(wcagLevel(ratio)) })}
                  onClick={() => setPicked([text.id, ground.id])}
                >
                  <span className="pair-sample" style={{ color: text.hex }} translate="no" aria-hidden="true">
                    Aa
                  </span>
                  <span className="pair-ratio num">
                    {good ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <X size={16} strokeWidth={3} aria-hidden="true" />}
                    {number}
                  </span>
                </button>
              );
            })}
          </li>
        ))}
      </ul>
      {chosen ? <Bench text={chosen[0]} ground={chosen[1]} language={language} onNext={picked && weakPair(colors, TARGET) ? () => setPicked(null) : undefined} /> : <p className="pairs-done">Every pair in this palette can carry text. That is rare.</p>}
    </section>
  );
}

function Bench({ text, ground, language, onNext }: { text: number; ground: number; language: string; onNext?: () => void }) {
  const { swatches, colors } = usePalette();
  const [front, behind] = [colors[text], colors[ground]];
  const ratio = contrastRatio(front, behind);
  const fine = ratio >= TARGET;
  const fixes = fine ? [] : repairPair(colors, text, ground, TARGET);
  const best = fixes[0];
  const names = { text: colorName(front), ground: colorName(behind) };

  const take = (fix: (typeof fixes)[number]) => {
    const old = colors[fix.index];
    // The pair stays on the bench, so everybody sees that it passes now.
    palette.recolor(swatches[fix.index].id, fix.repair.hex);
    toast.success(t("{old} is now {new}", { old: old.toUpperCase(), new: fix.repair.hex.toUpperCase() }), { id: "repair", action: { label: t("Undo"), onClick: palette.undo } });
  };

  const after = best ? colors.map((hex, at) => (at === best.index ? best.repair.hex : hex)) : colors;
  return (
    <div className="bench">
      <Sample title={t("Now")} front={front} behind={behind} language={language} />
      {best ? <Sample title={t("Repaired")} front={after[text]} behind={after[ground]} language={language} /> : null}
      <div className="bench-words">
        <h3 data-user-content="">{t("{text} on {ground}", names)}</h3>
        {fine ? <p>{t("This pair reaches {ratio} to 1. It can carry text of any size.", { ratio: formatRatio(ratio, language) })}</p> : null}
        {best ? (
          <>
            <p>
              {best.change === "text"
                ? t("The nearest text colour that passes is {hex}. {after} of {all} pairs would pass then.", { hex: best.repair.hex.toUpperCase(), after: passing(after, TARGET).pass, all: passing(after, TARGET).all })
                : t("The nearest background that passes is {hex}. {after} of {all} pairs would pass then.", { hex: best.repair.hex.toUpperCase(), after: passing(after, TARGET).pass, all: passing(after, TARGET).all })}
            </p>
            <div className="bench-buttons">
              {fixes.map((fix, order) => (
                <button key={fix.change} type="button" className={order ? "btn line" : "btn"} onClick={() => take(fix)}>
                  {fix.change === "text" ? t("Change the text to {hex}", { hex: fix.repair.hex.toUpperCase() }) : t("Change the background to {hex}", { hex: fix.repair.hex.toUpperCase() })}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {fine && onNext ? (
          <div className="bench-buttons">
            <button type="button" className="btn" onClick={onNext}>
              Show the next weak pair
            </button>
          </div>
        ) : null}
        {!fine && !best ? <p>Neither colour can reach 4.5 to 1 against the other without losing its hue.</p> : null}
      </div>
    </div>
  );
}

function Sample({ title, front, behind, language }: { title: string; front: string; behind: string; language: string }) {
  return (
    <figure className="bench-sample" style={{ background: behind, color: front }}>
      <p aria-hidden="true">Can you read this from the other side of the pool?</p>
      <figcaption>
        <span>{title}</span>
        <span className="num">{t("{ratio} to 1", { ratio: formatRatio(contrastRatio(front, behind), language) })}</span>
      </figcaption>
    </figure>
  );
}
