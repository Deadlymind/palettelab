"use client";
import { t } from "@/i18n";
import { sheetSettings } from "@/lib/bench/state";
import { type FormatId, formatOf, hasNotation, paletteToExport } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { LONGEST_NAME, suggestName } from "@/lib/palette/library";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { FormatList } from "../format-list";
import { NotationChoice } from "../notation-choice";
import { SheetView } from "../sheet-view";

/** Formats in which the colours carry a name of their own, so that no prefix is needed. */
const NAMED: readonly FormatId[] = ["ase", "gpl", "svg", "png"];

/** Takes the palette out: what is shown is what is copied and saved. */
export function ExportDrawer() {
  useLocale();
  const { colors, title } = usePalette();
  const settings = sheetSettings.use();
  const { format, notation, prefix } = settings;
  const suggested = suggestName(colors);

  return (
    <Drawer title="Export palette" about={t(formatOf(format).about)} className="export-drawer">
      <div className="export">
        <FormatList value={format} onPick={(next) => sheetSettings.set({ ...settings, format: next })} />
        <div className="export-names">
          <label className="labelled">
            <span>Palette name</span>
            <input className="entry" dir="auto" translate="no" value={title} maxLength={LONGEST_NAME} placeholder={suggested} autoComplete="off" onChange={(event) => palette.rename(event.target.value)} />
          </label>
          {NAMED.includes(format) ? null : (
            <label className="labelled">
              <span>Variable prefix</span>
              <input className="entry" dir="ltr" translate="no" value={prefix} maxLength={32} spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(event) => sheetSettings.set({ ...settings, prefix: event.target.value })} />
              <span className="hint quiet">{t("The first colour is called {name}.", { name: `${slugify(prefix, "palette")}-1` })}</span>
            </label>
          )}
          {hasNotation(format) ? <NotationChoice value={notation} onPick={(next) => sheetSettings.set({ ...settings, notation: next })} /> : null}
        </div>
        <SheetView format={format} sheet={{ colors: paletteToExport(colors, prefix), title: title.trim() || suggested, notation, prefix }} />
      </div>
    </Drawer>
  );
}
