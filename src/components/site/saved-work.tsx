"use client";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { CLASSIC_LIBRARY, classicLibrary, forgetClassic, useClassicSaves } from "@/lib/palette/classic";
import { CLASSIC_PALETTE } from "@/lib/palette/paint";
import { samePalette } from "@/lib/palette/recent";
import { library } from "@/lib/palette/saved";
import { forgetWork, recent, usePalette } from "@/lib/palette/store";
import { DEFAULT_PALETTE } from "@/lib/site";
import { useLocale } from "@/use-locale";

/** Says what happened, with one way back for all of it. */
function say(text: string, ways: (() => void)[], classicToo: boolean): void {
  const undo = () => {
    for (const back of ways) back();
  };
  toast.success(text, { description: classicToo ? t("Also in the classic design.") : undefined, action: { label: t("Undo"), onClick: undo } });
}

/** Says what this browser keeps, and deletes it on request, in both designs: they share one address and one storage. */
export function SavedWork() {
  useLocale();
  const { canUndo, canRedo, colors, title, locks, mode } = usePalette();
  const strip = recent.use();
  const saved = library.use();
  const classic = useClassicSaves();
  const untouched = !canUndo && !canRedo && !title && !locks.size && mode === "random" && samePalette(colors, DEFAULT_PALETTE);
  const working = strip.length > 0 || !untouched;
  const keeps = saved.length > 0 || classic.saved > 0;

  const clear = () => {
    const ways = [forgetWork()];
    if (classic.open) ways.push(forgetClassic(CLASSIC_PALETTE));
    say(t("Cleared the saved work"), ways, classic.open);
  };
  const clearLibrary = () => {
    // Most of them are in both.
    const { size } = new Set([...saved, ...classicLibrary()].map(({ id }) => id));
    const ways = [library.clear().undo];
    if (classic.saved) ways.push(forgetClassic(CLASSIC_LIBRARY));
    say(plural(size, "Deleted {count} palette from your library", "Deleted {count} palettes from your library"), ways, classic.saved > 0);
  };

  return (
    <section className="qa saved-work" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved in this browser</h2>
      <div>
        {working || keeps || classic.open ? (
          <ul data-user-content="">
            {working ? <li>{t("The palette on screen, with its name and locks")}</li> : null}
            {strip.length ? <li>{plural(strip.length, "{count} palette in the strip of recent ones", "{count} palettes in the strip of recent ones")}</li> : null}
            {saved.length ? <li>{plural(saved.length, "{count} palette in your library", "{count} palettes in your library")}</li> : null}
            {classic.open ? <li>{t("The palette that is open in the classic design")}</li> : null}
            {classic.saved ? <li>{plural(classic.saved, "{count} palette saved in the classic design", "{count} palettes saved in the classic design")}</li> : null}
          </ul>
        ) : (
          <p>No palettes yet. This page shows the colours that everybody starts with.</p>
        )}
        <div className="saved-buttons">
          <button type="button" className="btn" disabled={!working && !classic.open} onClick={clear}>
            Clear saved work
          </button>
          {keeps ? (
            <button type="button" className="btn line" onClick={clearLibrary}>
              Delete the library
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
