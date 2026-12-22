"use client";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { copyColour, takeColours } from "@/lib/bench/actions";
import { resolve } from "@/lib/bench/refs";
import { scaleSettings } from "@/lib/bench/state";
import { single } from "@/lib/clicks";
import { contrastRatio, formatRatio, readableOn } from "@/lib/color/contrast";
import { hexToOklch } from "@/lib/color/convert";
import { FORMATS, type FormatId, hasNotation, scaleToExport } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { generateScale } from "@/lib/color/scale";
import { usePalette } from "@/lib/palette/store";
import { written } from "@/lib/words";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { PickColour } from "../fields";
import { NotationChoice } from "../notation-choice";
import { SheetView } from "../sheet-view";

const FIVE = [100, 300, 500, 700, 900];

/** One colour in, eleven steps out, from edge to edge. */
export function ScaleDrawer() {
  const language = useLocale();
  const { swatches, colors } = usePalette();
  const settings = scaleSettings.use();
  const strongest = colors.reduce((a, b) => (hexToOklch(b).c > hexToOklch(a).c ? b : a));
  const base = resolve(settings.base, swatches, strongest);
  const steps = generateScale(base);
  const name = slugify(settings.name, "brand");
  const set = (change: Partial<typeof settings>) => scaleSettings.set({ ...settings, ...change });

  return (
    <Drawer
      title="Scale generator"
      about="One colour becomes eleven steps of the same hue, and keeps its exact value on the step that fits it best."
      controls={<PickColour label={t("Base colour")} colors={colors} hex={base} onPick={(hex, index) => set({ base: index === null ? hex : swatches[index].id })} />}
    >
      <ul className="scale" aria-label={t("{name} scale", { name })}>
        {steps.map(({ step, hex, isBase }) => {
          const ratio = formatRatio(contrastRatio(hex, "#ffffff"), language);
          return (
            <li key={step}>
              <button
                type="button"
                style={{ background: hex, color: readableOn(hex), "--here": readableOn(hex) } as CSSProperties}
                onClick={() => copyColour(hex.toUpperCase())}
              >
                <span className="unseen">{t("{name} {step}: {hex}{base}. Contrast {ratio} to 1 on white. Copy.", { name, step, hex: written(hex), base: isBase ? ` ${t("(base colour)")}` : "", ratio })}</span>
                <b className="num" aria-hidden="true">
                  {step}
                </b>
                <span className="hex" aria-hidden="true">
                  {hex.toUpperCase()}
                </span>
                <span className="num" aria-hidden="true">
                  {ratio}
                </span>
                {isBase ? <em aria-hidden="true">Base</em> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="scale-note quiet">The small number is the contrast against white. Click a step to copy it.</p>
      <div className="scale-work">
        <div className="scale-side">
          <label className="labelled">
            <span>Scale name</span>
            <input className="entry" dir="ltr" translate="no" value={settings.name} maxLength={32} spellCheck={false} autoComplete="off" onChange={(event) => set({ name: event.target.value })} />
          </label>
          <button
            type="button"
            className="btn line"
            onClick={single(() =>
              takeColours(
                FIVE.map((wanted) => (steps.find(({ step }) => step === wanted) as (typeof steps)[number]).hex),
                "",
                t("Scale steps loaded into the palette"),
              ),
            )}
          >
            Use 5 steps as the palette
          </button>
        </div>
        <SheetView
          format={settings.format}
          sheet={{ colors: scaleToExport(steps, name), title: name, notation: settings.notation, prefix: name }}
          title={`${name} scale`}
          choices={
            <>
              <label className="labelled">
                <span>Format</span>
                <select className="entry" value={settings.format} onChange={(event) => set({ format: event.target.value as FormatId })}>
                  {FORMATS.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {t(label)}
                    </option>
                  ))}
                </select>
              </label>
              {hasNotation(settings.format) ? <NotationChoice value={settings.notation} onPick={(notation) => set({ notation })} /> : null}
            </>
          }
        />
      </div>
    </Drawer>
  );
}
