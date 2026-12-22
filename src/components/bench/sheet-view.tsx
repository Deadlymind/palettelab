"use client";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { type FormatId, isCode, type Sheet, toBlob, toSvg, toText } from "@/lib/color/export";
import { FileView } from "./file-view";

/** Colours in one format: its text, the drawing, or what a swatch file holds. */
export function SheetView({ format, sheet, title = sheet.title, choices }: { format: FormatId; sheet: Sheet; title?: string; choices?: ReactNode }) {
  return (
    <FileView format={format} text={isCode(format) ? toText(format, sheet) : undefined} title={title} make={() => toBlob(format, sheet)} choices={choices}>
      {format === "ase" ? (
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
