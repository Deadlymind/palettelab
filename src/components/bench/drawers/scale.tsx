"use client";
import type { CSSProperties } from "react";
import { t } from "@/i18n";
import { SendMenu } from "@/kit";
import { copyColour, takeColours } from "@/lib/bench/actions";
import { resolve } from "@/lib/bench/refs";
import { scaleSettings } from "@/lib/bench/state";
import { contrastRatio, formatRatio, readableOn } from "@/lib/color/contrast";
import { hexToOklch, type Notation } from "@/lib/color/convert";
import { FORMATS, type FormatId, formatOf, hasNotation, isCode, type Sheet, scaleToExport, toBlob, toText } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { generateScale } from "@/lib/color/scale";
import { usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { PickColour } from "../fields";
import { FileView } from "../file-view";
import { NotationChoice } from "../notation-choice";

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
  const sheet: Sheet = { colors: scaleToExport(steps, name), title: name, notation: settings.notation, prefix: name };
  const format = formatOf(settings.format);

  return (
    <Drawer title="Scale generator" about="One colour becomes eleven steps with the same hue. The colour itself keeps its exact value on the step that fits it best." className="scale-drawer">
      <ul className="scale" aria-label={t("{name} scale", { name })}>
        {steps.map(({ step, hex, isBase }) => {
          const ratio = formatRatio(contrastRatio(hex, "#ffffff"), language);
          return (
            <li key={step}>
              <button
                type="button"
                style={{ background: hex, color: readableOn(hex), "--here": readableOn(hex) } as CSSProperties}
                aria-label={t("{name} {step}: {hex}{base}. Contrast {ratio} to 1 on white. Copy.", { name, step, hex: hex.toUpperCase(), base: isBase ? ` ${t("(base colour)")}` : "", ratio })}
                onClick={() => copyColour(hex.toUpperCase())}
              >
                <b className="num">{step}</b>
                <span className="hex">{hex.toUpperCase()}</span>
                <span className="num">{ratio}</span>
                {isBase ? <em>Base</em> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="scale-note quiet">The small number is the contrast against white. Click a step to copy it.</p>
      <div className="scale-work">
        <div className="scale-side">
          <PickColour label={t("Base colour")} colors={colors} hex={base} onPick={(hex, index) => set({ base: index === null ? hex : swatches[index].id })} />
          <label className="labelled">
            <span>Scale name</span>
            <input className="entry" dir="ltr" translate="no" value={settings.name} maxLength={32} spellCheck={false} autoComplete="off" onChange={(event) => set({ name: event.target.value })} />
          </label>
          <button
            type="button"
            className="btn line"
            onClick={() =>
              takeColours(
                FIVE.map((wanted) => (steps.find(({ step }) => step === wanted) as (typeof steps)[number]).hex),
                "",
                t("Scale steps loaded into the palette"),
              )
            }
          >
            Use 5 steps as the palette
          </button>
        </div>
        <div className="scale-file">
          <div className="file-choices">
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
            {hasNotation(settings.format) ? <NotationChoice value={settings.notation} onPick={(notation: Notation) => set({ notation })} /> : null}
          </div>
          <FileView
            text={isCode(settings.format) ? toText(settings.format, sheet) : undefined}
            label={t(format.label)}
            title={`${name}-scale`}
            ending={format.ending}
            make={() => toBlob(settings.format, sheet)}
            more={<SendMenu like={{ name: `${name}.${format.ending}`, type: format.type }} make={async () => [new File([await toBlob(settings.format, sheet)], `${name}-scale.${format.ending}`, { type: format.type })]} className="btn line" iconSize={18} />}
          >
            <p>{t(format.about)}</p>
          </FileView>
        </div>
      </div>
    </Drawer>
  );
}
