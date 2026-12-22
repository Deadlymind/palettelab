"use client";
import { t } from "@/i18n";
import { SendMenu } from "@/kit";
import { sheetSettings } from "@/lib/bench/state";
import { formatOf, hasNotation, paletteToExport, type Sheet, toBlob } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { LONGEST_NAME, suggestName } from "@/lib/palette/library";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { FormatList } from "../format-list";
import { NotationChoice } from "../notation-choice";
import { SheetView } from "../sheet-view";

/** Takes the palette out: what is shown is what is copied and saved. */
export function ExportDrawer() {
  useLocale();
  const { colors, title } = usePalette();
  const settings = sheetSettings.use();
  const { format, notation, prefix } = settings;
  const { about, ending, type } = formatOf(format);
  const suggested = suggestName(colors);
  const name = title.trim() || suggested;
  const sheet: Sheet = { colors: paletteToExport(colors, prefix), title: name, notation, prefix };
  const example = slugify(prefix, "palette");

  return (
    <Drawer title="Export palette" about={t(about)} className="export-drawer">
      <div className="export">
        <FormatList value={format} onPick={(next) => sheetSettings.set({ ...settings, format: next })} />
        <div className="export-names">
          <label className="labelled">
            <span>Palette name</span>
            <input className="entry" dir="auto" translate="no" value={title} maxLength={LONGEST_NAME} placeholder={suggested} autoComplete="off" onChange={(event) => palette.rename(event.target.value)} />
          </label>
          {format === "svg" || format === "png" || format === "ase" || format === "gpl" ? null : (
            <label className="labelled">
              <span>Variable prefix</span>
              <input className="entry" dir="ltr" translate="no" value={prefix} maxLength={32} spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(event) => sheetSettings.set({ ...settings, prefix: event.target.value })} />
              <span className="hint quiet">
                {t("The first colour is called {name}.", { name: `${example}-1` })}
              </span>
            </label>
          )}
          {hasNotation(format) ? <NotationChoice value={notation} onPick={(next) => sheetSettings.set({ ...settings, notation: next })} /> : null}
        </div>
        <SheetView
          id={format}
          sheet={sheet}
          more={<SendMenu like={{ name: `palette.${ending}`, type }} make={async () => [new File([await toBlob(format, sheet)], `${slugify(name, "palette")}.${ending}`, { type })]} className="btn line" iconSize={18} />}
        />
      </div>
    </Drawer>
  );
}
