"use client";
import { Check, X } from "lucide-react";
import { type CSSProperties, type MouseEvent, useState } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { byKeyboard, focusSoon, single } from "@/lib/clicks";
import { contrastRatio, formatRatio, WCAG, wcagLevel } from "@/lib/color/contrast";
import { colorName } from "@/lib/color/names";
import { lostWith, passing, repairPair, weakPair } from "@/lib/color/repair";
import { palette, usePalette } from "@/lib/palette/store";
import { cost, written } from "@/lib/words";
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
          {t("{pass} of {all} pairs reach 4.5 to 1, which is what WCAG asks of running text. Choose a pair that fails and PaletteLab finds the nearest colour of the same hue that passes.", { pass, all })}
        </p>
      </div>
      <ul className="pairs-rows" style={{ "--wide": swatches.length - 1, "--slim": Math.min(5, swatches.length - 1) } as CSSProperties}>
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
                  aria-label={t("Text {fg} on background {bg}: {ratio} to 1, {level}", { fg: written(text.hex), bg: written(ground.hex), ratio: number, level: t(wcagLevel(ratio)) })}
                  onClick={() => setPicked([text.id, ground.id])}
                >
                  <span className="pair-sample" style={{ color: text.hex }} data-sample="Aa" aria-hidden="true" />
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
      {chosen ? (
        <Bench
          text={chosen[0]}
          ground={chosen[1]}
          language={language}
          onRepair={() => setPicked([swatches[chosen[0]].id, swatches[chosen[1]].id])}
          onNext={picked && weakPair(colors, TARGET) ? () => setPicked(null) : undefined}
        />
      ) : (
        <p className="pairs-done">Every pair in this palette can carry text. That is rare.</p>
      )}
    </section>
  );
}

function Bench({ text, ground, language, onRepair, onNext }: { text: number; ground: number; language: string; onRepair: () => void; onNext?: () => void }) {
  const { swatches, colors } = usePalette();
  const [front, behind] = [colors[text], colors[ground]];
  const ratio = contrastRatio(front, behind);
  const fine = ratio >= TARGET;
  const fixes = fine ? [] : repairPair(colors, text, ground, TARGET);
  const best = fixes[0];
  const names = { text: colorName(front), ground: colorName(behind) };

  const take = (event: MouseEvent, fix: (typeof fixes)[number]) => {
    const old = colors[fix.index];
    const words = event.currentTarget.closest(".bench-words");
    if (byKeyboard(event)) focusSoon(() => words?.querySelector("button"));
    // The pair stays on the bench, so everybody sees that it passes now.
    onRepair();
    palette.recolor(swatches[fix.index].id, fix.repair.hex);
    toast.success(t("{old} is now {new}", { old: written(old), new: written(fix.repair.hex) }), { id: "repair", action: { label: t("Undo"), onClick: palette.undo } });
  };

  const after = best ? colors.map((hex, at) => (at === best.index ? best.repair.hex : hex)) : colors;
  const lost = best ? lostWith(colors, best.index, best.repair.hex, TARGET) : [];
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
                ? t("The nearest text colour of the same hue that passes is {hex}. {after} of {all} pairs would pass then.", { hex: written(best.repair.hex), after: passing(after, TARGET).pass, all: passing(after, TARGET).all })
                : t("The nearest background of the same hue that passes is {hex}. {after} of {all} pairs would pass then.", { hex: written(best.repair.hex), after: passing(after, TARGET).pass, all: passing(after, TARGET).all })}
              {lost.length > 9 ? ` ${cost(best.repair.hex, lost)}` : null}
            </p>
            <div className="bench-buttons">
              {fixes.map((fix, order) => (
                <button key={fix.change} type="button" className={order ? "btn line" : "btn"} onClick={single((event) => take(event, fix))}>
                  {fix.change === "text" ? t("Change the text to {hex}", { hex: written(fix.repair.hex) }) : t("Change the background to {hex}", { hex: written(fix.repair.hex) })}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {fine && onNext ? (
          <div className="bench-buttons">
            <button type="button" className="btn" onClick={single(onNext)}>
              Show the next weak pair
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Sample({ title, front, behind, language }: { title: string; front: string; behind: string; language: string }) {
  return (
    <figure className="bench-sample" style={{ background: behind, color: front }}>
      <p aria-hidden="true" data-sample={t("Can you read this from the other side of the pool?")} />
      <figcaption>
        <span>{title}</span>
        <span className="num">{t("{ratio} to 1", { ratio: formatRatio(contrastRatio(front, behind), language) })}</span>
      </figcaption>
    </figure>
  );
}
