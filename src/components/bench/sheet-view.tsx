"use client";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { type FormatId, formatOf, isCode, type Sheet, toBlob, toSvg, toText } from "@/lib/color/export";
import { FileView } from "./file-view";

/** The palette in one format: its text, the drawing, or what a swatch file holds. */
export function SheetView({ id, sheet, more }: { id: FormatId; sheet: Sheet; more?: ReactNode }) {
  const { label, ending } = formatOf(id);
  return (
    <FileView text={isCode(id) ? toText(id, sheet) : undefined} label={t(label)} title={sheet.title} ending={ending} make={() => toBlob(id, sheet)} more={more}>
      {id === "ase" ? (
        <ol className="swatch-list" data-user-content="">
          {sheet.colors.map((color) => (
            <li key={color.name}>
              <span style={{ background: color.hex }} aria-hidden="true" />
              {color.label}
            </li>
          ))}
        </ol>
      ) : (
        <div className="sheet" role="img" aria-label={t("Swatch sheet of this palette")} dangerouslySetInnerHTML={{ __html: toSvg(sheet.colors, sheet.title) }} />
      )}
    </FileView>
  );
}
