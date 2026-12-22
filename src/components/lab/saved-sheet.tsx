"use client";

import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState, type FormEvent } from "react";
import { BookmarkPlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LocalizedText } from "@/components/site/localized-text";
import { colorName } from "@/lib/color/names";
import { deletePalette, renamePalette, savePalette, useSavedPalettes } from "@/lib/storage";

const STORAGE_ERROR = "Could not save: browser storage is full or unavailable.";

export function SavedSheet({
  open,
  onOpenChange,
  colors,
  onLoad,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colors: string[];
  onLoad: (colors: string[]) => void;
}) {
  const lang = useLocale();
  const saved = useSavedPalettes().map((p) => (p.name ? p : { ...p, name: t("Untitled") }));
  const [name, setName] = useState("");
  const suggested = t("{first} to {last}", {
    first: colorName(colors[0]),
    last: colorName(colors[colors.length - 1]),
  });
  const alreadySaved = saved.some((p) => p.colors.join() === colors.join());

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    if (savePalette(name.trim() || suggested, colors)) {
      toast.success("Palette saved on this device");
      setName("");
    } else {
      toast.error(STORAGE_ERROR);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={rtl() ? "left" : "right"} className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="pe-12">
          <SheetTitle className="font-display text-xl">Saved palettes</SheetTitle>
          <SheetDescription>Kept in this browser&apos;s local storage. Nothing is uploaded.</SheetDescription>
        </SheetHeader>

        <form onSubmit={onSave} className="flex flex-col gap-3 border-y bg-muted/30 px-4 py-4">
          <div className="flex h-10 overflow-hidden rounded-lg border border-foreground/10" aria-hidden="true">
            {colors.map((c, i) => (
              <span key={`${c}-${i}`} className="flex-1" style={{ background: c }} />
            ))}
          </div>
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="save-name">
              Name for the current palette
            </label>
            <input
              id="save-name"
              dir="auto"
              translate="no"
              value={name}
              maxLength={80}
              placeholder={suggested}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
            />
            <Button type="submit" size="lg">
              <BookmarkPlus /> Save
            </Button>
          </div>
          {alreadySaved && <p className="text-xs text-muted-foreground">The current palette is already in your saved list.</p>}
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {saved.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No saved palettes yet. Name the current one above and press Save.
            </p>
          ) : (
            <ul className="flex flex-col gap-3" aria-label="Saved palettes">
              {saved.map((p) => (
                <li key={p.id} className="rounded-xl border bg-card p-3">
                  <button
                    type="button"
                    onClick={() => {
                      onLoad(p.colors);
                      onOpenChange(false);
                      toast.success(<LocalizedText message="Loaded “{name}”" values={{ name: p.name }} />);
                    }}
                    aria-label={t("Load {name} ({count} colours)", { name: p.name, count: p.colors.length })}
                    title="Load this palette"
                    className="flex h-12 w-full overflow-hidden rounded-lg border border-foreground/10 outline-none transition-transform hover:scale-[1.01] focus-visible:ring-3 focus-visible:ring-ring/60"
                  >
                    {p.colors.map((c, i) => (
                      <span key={`${c}-${i}`} className="h-full flex-1" style={{ background: c }} />
                    ))}
                  </button>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      dir="auto"
                      translate="no"
                      defaultValue={p.name}
                      maxLength={80}
                      aria-label={t("Rename {name}", { name: p.name })}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        if (next && next !== p.name && !renamePalette(p.id, next)) toast.error(STORAGE_ERROR);
                        if (!next) e.target.value = p.name;
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm font-medium outline-none hover:border-input focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
                    />
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString(lang) : ""}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("Delete {name}", { name: p.name })}
                      onClick={() => {
                        if (deletePalette(p.id)) toast.success(<LocalizedText message="Deleted “{name}”" values={{ name: p.name }} />);
                        else toast.error(STORAGE_ERROR);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
