"use client";
import { Copy, Download } from "lucide-react";
import { useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";
import { single } from "@/lib/clicks";
import { FORMATS, type FormatId, formatOf, isCode, paletteToExport, type Sheet, toBlob, toSvg, toText } from "@/lib/color/export";
import { suggestName } from "@/lib/palette/library";
import { usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";

/** The files themselves, not a list of promises: what is shown here is what is copied and saved. */
export function Take() {
  useLocale();
  const { colors, title } = usePalette();
  const [id, setId] = useState<FormatId>("css");
  const { label, ending, about } = formatOf(id);
  const name = title || suggestName(colors);
  const sheet: Sheet = { colors: paletteToExport(colors, "palette"), title: name, notation: "hex", prefix: "palette" };

  const download = async () => {
    try {
      save(await toBlob(id, sheet), fileName(name, ending));
    } catch {
      toast.error(t("This file could not be made in this browser. Try another format."));
    }
  };

  return (
    <section className="take" aria-labelledby="take-title">
      <div className="take-side">
        <h2 id="take-title">Take it with you</h2>
        <fieldset>
          <legend className="unseen">Format</legend>
          {FORMATS.map((format) => (
            <label key={format.id}>
              <input type="radio" name="take" className="unseen" checked={format.id === id} onChange={() => setId(format.id)} />
              {t(format.label)}
            </label>
          ))}
        </fieldset>
      </div>
      <div className="take-file">
        <div className="take-bar">
          <p>{t(about)}</p>
          <div className="take-buttons">
            {isCode(id) ? (
              <button type="button" className="btn" onClick={() => void copy(toText(id, sheet), t("{format} copied", { format: t(label) }))}>
                <Copy size={18} aria-hidden="true" />
                Copy
              </button>
            ) : null}
            <button type="button" className={isCode(id) ? "btn line" : "btn"} onClick={single(() => void download())}>
              <Download size={18} aria-hidden="true" />
              Download
            </button>
          </div>
        </div>
        {isCode(id) ? (
          <pre tabIndex={0} aria-label={t("Preview of the file")}>
            <code>{toText(id, sheet)}</code>
          </pre>
        ) : id === "ase" ? (
          <ol className="take-swatches" data-user-content="">
            {sheet.colors.map((color) => (
              <li key={color.name}>
                <span style={{ background: color.hex }} aria-hidden="true" />
                {color.label}
              </li>
            ))}
          </ol>
        ) : (
          <div className="take-sheet" role="img" aria-label={t("Swatch sheet of this palette")} dangerouslySetInnerHTML={{ __html: toSvg(sheet.colors, name) }} />
        )}
      </div>
    </section>
  );
}
