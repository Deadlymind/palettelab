"use client";
import { Check, FileUp } from "lucide-react";
import { useEffect } from "react";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { clearText, CUT_SHORT, estimatedWords, leftOutWords, readText, takeColours, unreadWords } from "@/lib/bench/actions";
import { NO_SOURCE, type Source, source } from "@/lib/bench/state";
import { single } from "@/lib/clicks";
import { readableOn } from "@/lib/color/contrast";
import { pickDistinct } from "@/lib/color/collect";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { colorName } from "@/lib/color/names";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";

const SAMPLE = `/* The night shift at Moonrise Lido */
.pool    { background: linear-gradient(#0b3c49, #13505b); }
.rope    { border-color: #ff7f51; }
.towel   { color: moccasin; }
.whistle { fill: hsl(12 88% 58%); }
.cocoa   { background: #3b1f2b; }
`;

/** Any text goes in, and every colour that is written in it comes out. */
export function TextDrawer({ onPick }: { onPick: () => void }) {
  useLocale();
  const now = source.use();
  const { text, read, found, chosen, seeThrough, toned, leftOut, estimated, unread, cutShort, title } = now;
  // The text is read once somebody stops typing in it.
  useEffect(() => {
    if (text === read) return;
    const timer = setTimeout(() => readText(text), 200);
    return () => clearTimeout(timer);
  }, [text, read]);

  /** Something new here: a message that would take back what was before it goes. */
  const change = (next: Source) => {
    toast.dismiss("tool");
    source.set(next);
  };
  const toggle = (hex: string) => {
    const next = new Set(chosen);
    if (!next.delete(hex)) next.add(hex);
    change({ ...now, chosen: next });
  };
  const use = found.filter(({ hex }) => chosen.has(hex)).map(({ hex }) => hex);
  const best = pickDistinct(found, MAX_COLORS);
  const full = use.length >= MAX_COLORS;

  return (
    <Drawer title="Colours from any text" about="Paste a style sheet, an SVG, a JSON file or a mail. The colours written in it are found and counted.">
      <div className="collect">
        <div className="collect-in">
          <textarea
            className="entry"
            aria-label={t("Text with colours in it")}
            placeholder={t("Paste text here")}
            spellCheck={false}
            value={text}
            onChange={(event) => change(event.target.value ? { ...now, text: event.target.value, title: "" } : NO_SOURCE)}
          />
          <div className="buttons">
            <button type="button" className="btn line" onClick={onPick}>
              <FileUp size={18} aria-hidden="true" />
              Open a file
            </button>
            {text ? (
              <button type="button" className="btn line" onClick={single(clearText)}>
                Clear the text
              </button>
            ) : (
              <button type="button" className="btn line" onClick={single(() => readText(SAMPLE))}>
                Try a sample
              </button>
            )}
          </div>
        </div>
        <div className="collect-out">
          {found.length ? (
            <>
              <div className="collect-bar">
                <p>
                  <strong>{plural(found.length, "{count} colour found", "{count} colours found")}</strong>
                  {title ? (
                    <span className="quiet" translate="no">
                      {" "}
                      <bdi>{title}</bdi>
                    </span>
                  ) : null}
                </p>
                {best.length !== use.length || best.some((hex) => !chosen.has(hex)) ? (
                  <button type="button" className="as-link" onClick={() => change({ ...now, chosen: new Set(best) })}>
                    Choose the most frequent ones
                  </button>
                ) : null}
              </div>
              {seeThrough ? <p className="quiet">{plural(seeThrough, "{count} place was see-through. The colour is taken without it.", "{count} places were see-through. The colours are taken without it.")}</p> : null}
              {toned ? <p className="quiet">{plural(toned, "{count} place asks for a colour that ordinary screens cannot show. It is toned down until it fits.", "{count} places ask for colours that ordinary screens cannot show. They are toned down until they fit.")}</p> : null}
              {estimated ? <p className="quiet">{estimatedWords(estimated)}</p> : null}
              {leftOut ? <p className="quiet">{leftOutWords(leftOut)}</p> : null}
              {unread ? <p className="quiet">{unreadWords(unread)}</p> : null}
              {cutShort ? <p className="quiet">{t(CUT_SHORT)}</p> : null}
              <ul className="collect-list">
                {found.slice(0, 200).map(({ hex, count, from }) => {
                  const on = chosen.has(hex);
                  return (
                    <li key={hex}>
                      <label style={{ background: hex, color: readableOn(hex) }} title={from || undefined}>
                        <input type="checkbox" className="unseen" checked={on} disabled={full && !on} onChange={() => toggle(hex)} aria-label={`${hex.toUpperCase()}, ${colorName(hex)}, ${plural(count, "{count} time", "{count} times")}`} />
                        <span className="hex">{hex.toUpperCase()}</span>
                        <span className="num">{count}×</span>
                        {on ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : null}
                      </label>
                    </li>
                  );
                })}
              </ul>
              {found.length > 200 ? <p className="quiet">The 200 most frequent ones are shown.</p> : null}
              <div className="buttons">
                <button type="button" className="btn" disabled={use.length < MIN_COLORS} onClick={single(() => takeColours(use, title.replace(/\.\w+$/, ""), t("Colours loaded into the palette")))}>
                  {use.length < MIN_COLORS ? t("Choose at least two colours") : plural(use.length, "Use this colour", "Use these {count} colours")}
                </button>
                {full ? <p className="quiet">Ten colours are the most a palette can hold.</p> : null}
              </div>
            </>
          ) : text && text === read ? (
            <>
              <p className="empty">No colours yet. PaletteLab looks for values such as #0F6E74, teal or rgb(15 110 116).</p>
              {leftOut ? <p className="quiet">{leftOutWords(leftOut)}</p> : null}
            </>
          ) : (
            <p className="empty">The colours appear here, the most frequent first.</p>
          )}
        </div>
      </div>
    </Drawer>
  );
}
