"use client";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { samePalette } from "@/lib/palette/recent";
import { library } from "@/lib/palette/saved";
import { forgetWork, recent, usePalette } from "@/lib/palette/store";
import { DEFAULT_PALETTE } from "@/lib/site";
import { useLocale } from "@/use-locale";

/** Says what this browser keeps, and deletes it on request. */
export function SavedWork() {
  useLocale();
  const { canUndo, canRedo, colors, title, locks, mode } = usePalette();
  const strip = recent.use();
  const saved = library.use();
  const untouched = !canUndo && !canRedo && !title && !locks.size && mode === "random" && samePalette(colors, DEFAULT_PALETTE);
  const working = strip.length > 0 || !untouched;

  const clear = () => {
    const undo = forgetWork();
    toast.success(t("Cleared the saved work"), { action: { label: t("Undo"), onClick: undo } });
  };
  const clearLibrary = () => {
    const { undo } = library.clear();
    toast.success(plural(saved.length, "Deleted {count} palette from your library", "Deleted {count} palettes from your library"), { action: { label: t("Undo"), onClick: undo } });
  };

  return (
    <section className="qa saved-work" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved in this browser</h2>
      <div>
        {working || saved.length ? (
          <ul data-user-content="">
            {working ? <li>{t("The palette on screen, with its name and locks")}</li> : null}
            {strip.length ? <li>{plural(strip.length, "{count} palette in the strip of recent ones", "{count} palettes in the strip of recent ones")}</li> : null}
            {saved.length ? <li>{plural(saved.length, "{count} palette in your library", "{count} palettes in your library")}</li> : null}
          </ul>
        ) : (
          <p>No palettes yet. This page shows the colours that everybody starts with.</p>
        )}
        <div className="saved-buttons">
          <button type="button" className="btn" disabled={!working} onClick={clear}>
            Clear saved work
          </button>
          {saved.length ? (
            <button type="button" className="btn line" onClick={clearLibrary}>
              Delete the library
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
