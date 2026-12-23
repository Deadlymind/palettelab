"use client";
import { BookmarkPlus, FileDown, FileUp, Trash2 } from "lucide-react";
import { type FormEvent, type MouseEvent, useEffect, useState } from "react";
import { t } from "@/i18n";
import { fileName, save, toast } from "@/kit";
import { changeSaved, keepPalette, takeColours } from "@/lib/bench/actions";
import { newTags } from "@/lib/bench/state";
import { cleanTags, LONGEST_NAME, nameOf, news, packLibrary, type Saved, searchLibrary, suggestName, tagsOf } from "@/lib/palette/library";
import { byKeyboard, focusSoon, single } from "@/lib/clicks";
import { library } from "@/lib/palette/saved";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";

/** The day on this device, as it sorts in a folder: 2026-12-22. */
const today = (): string => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};

/** More tags than this wait behind a button. */
const FIRST_TAGS = 24;

export function LibraryDrawer({ onPick }: { onPick: () => void }) {
  useLocale();
  const list = library.use();
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [allTags, setAllTags] = useState(false);
  const tags = tagsOf(list);
  // The last palette with a tag may be gone while the list is still filtered by it.
  const only = tags.some((entry) => entry.tag === tag) ? tag : null;
  const shown = searchLibrary(list, query, only);

  const pack = () => save(new Blob([packLibrary(list)], { type: "application/json" }), fileName(`palettes ${today()}`, "json"));

  return (
    <Drawer
      title="Library"
      about="Kept in this browser, on this device. Nothing is uploaded."
      controls={
        <>
          <button type="button" className="btn line" onClick={onPick}>
            <FileUp size={18} aria-hidden="true" />
            Open a library file
          </button>
          <button type="button" className="btn line" disabled={!list.length} title={list.length ? undefined : t("Save a palette first")} onClick={single(pack)}>
            <FileDown size={18} aria-hidden="true" />
            Save all as one file
          </button>
        </>
      }
    >
      <div className="library">
        <SaveForm list={list} />
        <div className="library-list">
          {list.length ? (
            <div className="library-find">
              <input type="search" className="entry" data-search-field="" aria-label={t("Search your library")} placeholder={t("Name, tag, colour or #hex")} value={query} onChange={(event) => setQuery(event.target.value)} />
              {tags.length ? (
                <ul aria-label={t("Tags")}>
                  {(allTags ? tags : tags.slice(0, FIRST_TAGS)).map((entry) => (
                    <li key={entry.tag}>
                      <button type="button" aria-pressed={only === entry.tag} onClick={single(() => setTag(only === entry.tag ? null : entry.tag))}>
                        <bdi translate="no">{entry.tag}</bdi> <span className="num">{entry.count}</span>
                      </button>
                    </li>
                  ))}
                  {tags.length > FIRST_TAGS && !allTags ? (
                    <li>
                      <button type="button" onClick={() => setAllTags(true)}>
                        {t("Show all {count} tags", { count: tags.length })}
                      </button>
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}
          {shown.length ? (
            <ul className="library-rows" aria-label={t("Saved palettes")}>
              {shown.map((entry) => (
                <Entry key={entry.id} entry={entry} />
              ))}
            </ul>
          ) : list.length ? (
            <div className="empty">
              <p>No palette matches that.</p>
              <button
                type="button"
                className="btn line"
                onClick={() => {
                  setQuery("");
                  setTag(null);
                }}
              >
                Show all palettes
              </button>
            </div>
          ) : (
            <div className="empty">
              <p>Nothing saved yet. Give the palette above a name, or just press Save.</p>
              <p>Later you find it here by its name, its tags or its colours, and one file takes all of them to another computer.</p>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function SaveForm({ list }: { list: readonly Saved[] }) {
  const { colors, title } = usePalette();
  const tags = newTags.use();
  const known = library.find(list, colors);
  const more = known !== undefined && news(known, title, tags) !== null;
  // Tags that nobody sees any more belong to no palette.
  useEffect(() => () => newTags.set(""), []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    keepPalette();
  };
  return (
    <form className="library-save" onSubmit={submit}>
      <span className="field library-now" aria-hidden="true" />
      <label className="labelled">
        <span>Name</span>
        <input className="entry" dir="auto" translate="no" value={title} maxLength={LONGEST_NAME} placeholder={suggestName(colors)} autoComplete="off" onChange={(event) => palette.rename(event.target.value)} />
      </label>
      <label className="labelled">
        <span>Tags, with commas between them</span>
        <input className="entry" dir="auto" translate="no" value={tags} maxLength={200} placeholder={t("client, spring")} autoComplete="off" onChange={(event) => newTags.set(event.target.value)} />
      </label>
      {known ? (
        <>
          <p className="quiet">The palette above is in your library already.</p>
          {more ? <p className="quiet">Save gives it the new name or tags.</p> : null}
        </>
      ) : null}
      <button type="submit" className="btn" disabled={known !== undefined && !more}>
        <BookmarkPlus size={20} aria-hidden="true" />
        Save
      </button>
    </form>
  );
}

function Entry({ entry }: { entry: Saved }) {
  const language = useLocale();
  const name = nameOf(entry);
  const forget = (event: MouseEvent) => {
    const row = event.currentTarget.closest("li");
    const heir = row?.nextElementSibling ?? row?.previousElementSibling;
    if (byKeyboard(event)) focusSoon(() => heir?.querySelector<HTMLElement>(".icon-btn") ?? document.querySelector<HTMLElement>(".library-save input"));
    const { undo } = library.remove(entry.id);
    toast(t("Deleted “{name}”", { name }), { id: `gone-${entry.id}`, action: { label: t("Undo"), onClick: undo } });
  };
  return (
    <li>
      <button type="button" className="library-load" aria-label={t("Load {name} ({count} colours)", { name, count: entry.colors.length })} title={t("Load this palette")} onClick={single(() => takeColours(entry.colors, entry.name, t("Loaded “{name}”", { name })))}>
        {entry.colors.map((hex, index) => (
          <span key={index} style={{ background: hex }} />
        ))}
      </button>
      <Written label={t("Rename {name}", { name })} value={name} onWrite={(next) => (next ? changeSaved(entry, next, entry.tags) : undefined)} className="library-name" />
      <Written label={t("Tags of {name}", { name })} value={entry.tags.join(", ")} placeholder={t("Add tags")} onWrite={(next) => changeSaved(entry, entry.name, cleanTags(next))} className="library-tags" />
      <span className="quiet num library-day">{entry.createdAt ? new Date(entry.createdAt).toLocaleDateString(language === "en" ? "en-GB" : language, { day: "numeric", month: "short", year: "numeric" }) : ""}</span>
      <button type="button" className="icon-btn" aria-label={t("Delete {name}", { name })} title={t("Delete {name}", { name })} onClick={single(forget)}>
        <Trash2 size={20} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Text that turns into a field when somebody clicks on it, and is stored when they leave. */
function Written({ label, value, placeholder, onWrite, className }: { label: string; value: string; placeholder?: string; onWrite: (text: string) => void; className: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const leave = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next !== undefined && next !== value) onWrite(next);
  };
  // Whoever reloads or closes the page while typing does not leave the field first.
  useEffect(() => {
    if (draft === null) return;
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  });
  return (
    <input
      className={`written ${className}`}
      dir="auto"
      translate="no"
      aria-label={label}
      value={draft ?? value}
      placeholder={placeholder}
      maxLength={className === "library-name" ? LONGEST_NAME : 200}
      autoComplete="off"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={leave}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          event.stopPropagation();
          setDraft(null);
        }
      }}
    />
  );
}
