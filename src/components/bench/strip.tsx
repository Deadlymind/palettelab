"use client";
import { BookmarkPlus, Link2, Redo2, Undo2 } from "lucide-react";
import { t } from "@/i18n";
import { copy } from "@/kit";
import { keepPalette } from "@/lib/bench/actions";
import { colorName } from "@/lib/color/names";
import { samePalette } from "@/lib/palette/recent";
import { shareUrl } from "@/lib/palette/share";
import { single } from "@/lib/clicks";
import { palette, recent, usePalette } from "@/lib/palette/store";
import { together } from "@/lib/words";
import { useLocale } from "@/use-locale";

/** The way back, step by step or straight to one of the last twenty palettes. */
export function Strip() {
  const language = useLocale();
  const { colors, canUndo, canRedo } = usePalette();
  const strip = recent.use();
  return (
    <div className="strip">
      <button type="button" className="icon-btn" aria-label={t("Undo")} title={t("Undo")} disabled={!canUndo} onClick={palette.undo}>
        <Undo2 size={20} aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" aria-label={t("Redo")} title={t("Redo")} disabled={!canRedo} onClick={palette.redo}>
        <Redo2 size={20} aria-hidden="true" />
      </button>
      {strip.length ? (
        <ul className="recent" aria-label={t("The last twenty palettes")}>
          {strip.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-current={samePalette(entry.colors, colors) || undefined}
                aria-label={t("Go back to {colors}", { colors: together(entry.colors.map(colorName)) })}
                onClick={() => palette.replace(entry.colors)}
              >
                {entry.colors.map((hex, index) => (
                  <span key={index} style={{ background: hex }} />
                ))}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="strip-empty">
          <span>Your last twenty palettes stay here.</span> <span className="strip-more">Nothing you pass by is lost.</span>
        </p>
      )}
      <div className="strip-end">
        <button type="button" className="strip-btn" title={t("Save to the library")} onClick={single(() => keepPalette())}>
          <BookmarkPlus size={20} aria-hidden="true" />
          <span>Save</span>
        </button>
        <button type="button" className="strip-btn" title={t("Copy a link to this palette")} onClick={() => void copy(shareUrl(colors, location.origin, language), t("Share link copied"))}>
          <Link2 size={20} aria-hidden="true" />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
