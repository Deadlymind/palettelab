"use client";
import { ArrowLeftRight, Check, X } from "lucide-react";
import { type CSSProperties, useRef } from "react";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { isThere, resolve } from "@/lib/bench/refs";
import { pair, type Ref } from "@/lib/bench/state";
import { bestPossible, lostWith, passing, repair, weakPair } from "@/lib/color/repair";
import { byKeyboard, focusSoon, single } from "@/lib/clicks";
import { contrastRatio, formatRatio, WCAG, wcag, wcagLevel } from "@/lib/color/contrast";
import { colorName } from "@/lib/color/names";
import { palette, usePalette } from "@/lib/palette/store";
import { cost, written } from "@/lib/words";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { PickColour } from "../fields";

const TARGETS: [number, string][] = [
  [WCAG.ui, "3 to 1, large text and controls"],
  [WCAG.aaNormal, "4.5 to 1, running text"],
  [WCAG.aaaNormal, "7 to 1, the strictest level"],
];

export function ContrastDrawer() {
  const language = useLocale();
  const { swatches, colors } = usePalette();
  const stored = pair.use();
  const sample = useRef<HTMLElement>(null);
  const target = stored?.target ?? WCAG.aaNormal;
  const suggest = () => {
    const [text, ground] = weakPair(colors, target) ?? [0, 1];
    return { text: swatches[text].id, ground: swatches[ground].id, target };
  };
  // Another palette may have come since a pair was chosen, and with it other colours.
  const now = stored && isThere(stored.text, swatches) && isThere(stored.ground, swatches) ? stored : suggest();
  const text = resolve(now.text, swatches, colors[0]);
  const ground = resolve(now.ground, swatches, colors[colors.length - 1]);
  const result = wcag(text, ground);
  const { pass, all } = passing(colors, now.target);

  const choose = (side: "text" | "ground") => (hex: string, index: number | null) => pair.set({ ...now, [side]: index === null ? hex : swatches[index].id });
  const verdicts: [string, string, boolean][] = [
    [t("AA, running text"), t("Needs 4.5:1"), result.aaNormal],
    [t("AA, large text"), t("Needs 3:1"), result.aaLarge],
    [t("AAA, running text"), t("Needs 7:1"), result.aaaNormal],
    [t("AAA, large text"), t("Needs 4.5:1"), result.aaaLarge],
    [t("Controls and graphics"), t("Needs 3:1"), result.ui],
  ];

  return (
    <Drawer title="Contrast checker" about="Every colour as text on every other one. Choose a pair to see it at work, and repair it when it fails.">
      <div className="contrast">
        <div className="contrast-all">
          <h3>{t("{pass} of {all} pairs reach {target} to 1", { pass, all, target: now.target.toLocaleString(language) })}</h3>
          <Matrix now={now} language={language} onPick={() => requestAnimationFrame(() => sample.current?.scrollIntoView({ block: "nearest" }))} />
        </div>
        <div className="contrast-pair">
          <div className="contrast-held">
            <figure ref={sample} className="contrast-show" style={{ background: ground, color: text }}>
              <figcaption className="ratio" aria-live="polite">
                <b className="num">{formatRatio(result.ratio, language)}</b> <span>to 1</span>
              </figcaption>
              {/* Only something to look at: the verdicts say the same in words. */}
              <div aria-hidden="true">
                <p className="contrast-large" data-sample={t("Large text reads like this")} />
                <p data-sample={t("Running text has to work much harder: on a dim screen, in the sun, and for tired eyes at the end of a long page.")} />
              </div>
            </figure>
            <Repair text={text} ground={ground} now={now} language={language} />
          </div>
        </div>
        <div className="contrast-pick">
          <PickColour label={t("Text colour")} colors={colors} hex={text} onPick={choose("text")} />
          <button type="button" className="icon-btn" aria-label={t("Swap colours")} title={t("Swap colours")} onClick={single(() => pair.set({ ...now, text: now.ground, ground: now.text }))}>
            <ArrowLeftRight size={22} aria-hidden="true" />
          </button>
          <PickColour label={t("Background colour")} colors={colors} hex={ground} onPick={choose("ground")} />
        </div>
        <ul className="verdicts">
          {verdicts.map(([label, need, good]) => (
            <li key={label}>
              {good ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <X size={20} strokeWidth={3} aria-hidden="true" />}
              <span>
                <strong>{label}</strong> <span className="quiet">{need}</span>
              </span>
              <span className="verdict">{good ? t("Pass") : t("Fail")}</span>
            </li>
          ))}
        </ul>
      </div>
    </Drawer>
  );
}

function Repair({ text, ground, now, language }: { text: string; ground: string; now: { text: Ref; ground: Ref; target: number }; language: string }) {
  const { swatches, colors } = usePalette();
  const { target } = now;
  const fine = contrastRatio(text, ground) >= target;
  const lost = (side: "text" | "ground", hex: string) => {
    const index = swatches.findIndex(({ id }) => id === now[side]);
    return index < 0 ? [] : lostWith(colors, index, hex, target);
  };
  const fixes = [
    { side: "text" as const, fix: repair(text, [ground], target), words: t("Change the text") },
    { side: "ground" as const, fix: repair(ground, [text], target), words: t("Change the background") },
  ]
    .filter((option) => option.fix !== null)
    .sort((a, b) => (a.fix?.distance ?? 0) - (b.fix?.distance ?? 0));

  const take = (side: "text" | "ground", hex: string) => {
    const ref = now[side];
    const old = side === "text" ? text : ground;
    // A colour that was only typed here is not in the palette.
    const typed = ref.startsWith("#");
    // A pair that nobody chose yet stays the one on screen, or the next weak one would take its place.
    pair.set(typed ? { ...now, [side]: hex } : { ...now });
    if (!typed) palette.recolor(ref, hex);
    toast.success(t("{old} is now {new}", { old: written(old), new: written(hex) }), { id: "palette", action: { label: t("Undo"), onClick: typed ? () => pair.set(now) : palette.undo } });
  };

  return (
    <div className="repair">
      <label className="repair-target">
        <span>Repair to</span>
        <select className="entry" value={target} onChange={(event) => pair.set({ ...now, target: Number(event.target.value) })}>
          {TARGETS.map(([value, words]) => (
            <option key={value} value={value}>
              {t(words)}
            </option>
          ))}
        </select>
      </label>
      {fine ? (
        <p className="repair-fine">
          <Check size={20} strokeWidth={3} aria-hidden="true" />
          <span>This pair is strong enough. There is nothing to repair.</span>
        </p>
      ) : fixes.length ? (
        <ul>
          {fixes.map(({ side, fix, words }) => {
            if (!fix) return null;
            const price = lost(side, fix.hex);
            return (
              <li key={side}>
                <button
                  type="button"
                  onClick={(event) => {
                    // The buttons go away with what they repair.
                    const goal = event.currentTarget.closest(".repair")?.querySelector("select");
                    if (byKeyboard(event)) focusSoon(() => goal);
                    take(side, fix.hex);
                  }}
                >
                  <span className="repair-sample" aria-hidden="true" data-sample="Aa" style={side === "text" ? { background: ground, color: fix.hex } : { background: fix.hex, color: text }} />
                  <span>
                    <strong>{words}</strong>
                    <span>{t("{old} becomes {new}", { old: written(side === "text" ? text : ground), new: written(fix.hex) })}</span>
                    <span className="num">{t("{ratio} to 1", { ratio: formatRatio(fix.ratio, language) })}</span>
                    {price.length ? <span className="repair-cost">{cost(fix.hex, price)}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{t("No colour can reach {target} to 1 here: against this background even black or white only gets to {best}.", { target: target.toLocaleString(language), best: formatRatio(bestPossible(ground), language) })}</p>
      )}
    </div>
  );
}

/** Rows are backgrounds, columns are texts. */
function Matrix({ now, language, onPick }: { now: { text: Ref; ground: Ref; target: number }; language: string; onPick: () => void }) {
  const { swatches } = usePalette();
  return (
    <div className="matrix-frame">
      <table className="matrix" data-many={swatches.length > 5 || undefined}>
        <thead>
          <tr>
            <td className="quiet">Background</td>
            {swatches.map(({ id, hex }) => (
              <th key={id} scope="col">
                <span style={{ background: hex }} aria-hidden="true" />
                <span className="hex">{hex.slice(1).toUpperCase()}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {swatches.map((ground, row) => (
            <tr key={ground.id}>
              <th scope="row">
                <span style={{ background: ground.hex }} aria-hidden="true" />
                <span className="hex">{ground.hex.slice(1).toUpperCase()}</span>
              </th>
              {swatches.map((text, column) => {
                if (row === column) return <td key={text.id} />;
                const ratio = contrastRatio(text.hex, ground.hex);
                const level = wcagLevel(ratio);
                const good = ratio >= now.target;
                return (
                  <td key={text.id}>
                    <button
                      type="button"
                      style={{ background: ground.hex, color: `var(--i${row})`, "--here": `var(--i${row})` } as CSSProperties}
                      aria-pressed={now.text === text.id && now.ground === ground.id}
                      title={t("{text} on {ground}", { text: colorName(text.hex), ground: colorName(ground.hex) })}
                      onClick={() => {
                        pair.set({ ...now, text: text.id, ground: ground.id });
                        onPick();
                      }}
                    >
                      <span className="unseen">{t("Text {fg} on background {bg}: {ratio} to 1, {level}", { fg: written(text.hex), bg: written(ground.hex), ratio: formatRatio(ratio, language), level: t(level) })}</span>
                      <span className="matrix-sample" aria-hidden="true" data-sample="Aa" style={{ color: text.hex }} />
                      <span className="num" aria-hidden="true">
                        {formatRatio(ratio, language)}
                      </span>
                      {!good ? (
                        <X size={16} strokeWidth={3} aria-hidden="true" />
                      ) : level === "AA" || level === "AAA" ? (
                        <span className="matrix-level" aria-hidden="true">
                          {level}
                        </span>
                      ) : (
                        <Check size={16} strokeWidth={3} aria-hidden="true" />
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
