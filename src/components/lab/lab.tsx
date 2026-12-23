"use client";

import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { LanguageMenu } from "../../app/language";
import { useEffect, useState } from "react";
import { Bookmark, Download, Eye, Link2, Plus, Redo2, Shuffle, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Logo } from "@/components/site/logo";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { VISIONS, type VisionId } from "@/lib/color/cvd";
import { HARMONIES, MAX_COLORS, type HarmonyId } from "@/lib/color/harmony";
import { shareUrl } from "@/lib/share";
import { DEFAULT_PALETTE } from "@/lib/site";
import { useSavedPalettes } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ContrastPanel } from "./contrast-panel";
import { ExportDialog } from "./export-dialog";
import { copyText, isInteractiveTarget, isTypingTarget, useClientReady } from "./helpers";
import { ImagePanel } from "./image-panel";
import { PaletteColumns } from "./palette-columns";
import { PreviewPanel } from "./preview-panel";
import { SavedSheet } from "./saved-sheet";
import { ScalePanel } from "./scale-panel";
import { usePalette } from "./use-palette";
import { VisionPanel } from "./vision-panel";

const TABS = [
  { id: "palette", label: "Palette" },
  { id: "image", label: "Image" },
  { id: "scale", label: "Scale" },
  { id: "contrast", label: "Contrast" },
  { id: "vision", label: "Vision" },
  { id: "preview", label: "Preview" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v);

/**
 * Room for the button that opens the other design. On a phone it stands beside the name, where the row is empty.
 * The words of other languages are longer: there it shows only its picture on windows where they need the place.
 */
const DESIGN_ROOM =
  "max-[450px]:[&_.ld-design]:absolute! max-[450px]:[&_.ld-design]:end-3 max-[450px]:[&_.ld-design]:top-0 max-[450px]:[&_.ld-design]:h-7! max-[450px]:[&_.ld-design::after]:top-[3px]! [html:not([lang=en])_&]:xl:max-[1360px]:[&_.ld-design_span]:hidden! [html:is([lang=ru],[lang=uk])_&]:xl:max-2xl:[&_.ld-design_span]:hidden!";
/** In other languages a tab keeps its word in one piece, as in English, and the words beside the icons go sooner. */
const TAB_ROOM = "min-w-max! whitespace-nowrap! [html:not([lang=en])_&]:xl:max-2xl:px-2!";
const WORD_ROOM = "[html:not([lang=en])_&]:max-md:hidden!";

function IconAction({
  label,
  shortcut,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { label: string; shortcut?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut && <kbd className="ms-2 font-mono text-[10px] opacity-70">{shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

function VisionSelect({ value, onChange }: { value: VisionId; onChange: (v: VisionId) => void }) {
  return (
    <Select dir={rtl() ? "rtl" : "ltr"} value={value} onValueChange={(v) => onChange(v as VisionId)}>
      <SelectTrigger className="min-w-44 max-w-full" aria-label="Simulate colour vision">
        <Eye className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VISIONS.map((v) => (
          <SelectItem key={v.id} value={v.id}>
            <span translate="no">{t(v.label)}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function LabInner() {
  const lang = useLocale();
  const palette = usePalette();
  const { colors, generate, undo, redo, canUndo, canRedo, add, replaceAll } = palette;
  const saved = useSavedPalettes();
  const [tab, setTab] = useState<TabId>(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return isTab(requested) ? requested : "palette";
  });
  const [harmony, setHarmony] = useState<HarmonyId>("random");
  const [vision, setVision] = useState<VisionId>("normal");
  const [exportOpen, setExportOpen] = useState(false);
  const [savedOpen, setSavedOpen] = useState(false);

  const changeTab = (next: string) => {
    if (!isTab(next)) return;
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "palette") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const mod = e.ctrlKey || e.metaKey;
      // On a Cyrillic, Greek or similar layout the key is not a Latin letter: go by its position then.
      const letter = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.replace(/^Key/, "").toLowerCase();
      if (mod && !e.altKey && letter === "z") {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && letter === "y") {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        redo();
        return;
      }
      if (e.code === "Space" && !mod && !e.altKey && tab === "palette" && !isInteractiveTarget(e.target)) {
        e.preventDefault();
        if (!e.repeat) generate(harmony);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [generate, harmony, redo, tab, undo]);

  const applyColors = (next: string[], message: string) => {
    replaceAll(next);
    changeTab("palette");
    toast.success(message);
  };

  return (
    <Tabs dir={rtl() ? "rtl" : "ltr"} value={tab} onValueChange={changeTab} className="flex h-dvh flex-col gap-0">
      <header className="z-30 shrink-0 border-b border-border/70 bg-background">
        <div className="relative flex min-h-14 flex-wrap items-center gap-x-2 px-3 sm:px-4">
          <Logo className="me-1 min-[450px]:max-[560px]:[&>span]:sr-only" />
          <div className="order-last -mx-1 w-[calc(100%+0.5rem)] overflow-x-auto overflow-y-hidden px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:order-none xl:mx-1 xl:w-auto xl:py-1">
            <TabsList aria-label="Tools">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className={cn("px-3", TAB_ROOM)}>
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <div className={cn("ms-auto flex min-h-14 max-w-full flex-wrap items-center justify-end gap-0.5", DESIGN_ROOM)}>
            <IconAction label="Undo" shortcut="Ctrl+Z" disabled={!canUndo} onClick={undo}>
              <Undo2 />
            </IconAction>
            <IconAction label="Redo" shortcut="Ctrl+Y" disabled={!canRedo} onClick={redo}>
              <Redo2 />
            </IconAction>
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden="true" />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" className="relative" onClick={() => setSavedOpen(true)} aria-label={t("Saved palettes ({count})", { count: saved.length })}>
                  <Bookmark /> <span className={cn("hidden sm:inline", WORD_ROOM)}>Saved</span>
                  {saved.length > 0 && (
                    <span className="rounded-full bg-brand-soft px-1.5 text-[11px] font-semibold text-brand tabular max-sm:absolute max-sm:top-0 max-sm:end-0 max-sm:px-1 max-sm:text-[10px] max-sm:leading-4">{saved.length}</span>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Save this palette or open a saved one</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  aria-label="Copy share link"
                  onClick={() => copyText(shareUrl(colors, lang), "Share link copied")}
                >
                  <Link2 /> <span className={cn("hidden sm:inline", WORD_ROOM)}>Share</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy a link to this palette</TooltipContent>
            </Tooltip>
            <Button className="mx-1 rounded-full px-3.5" onClick={() => setExportOpen(true)}>
              <Download /> Export
            </Button>
            <LanguageMenu />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <TabsContent value="palette" className="flex min-h-0 flex-1 flex-col outline-none">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border/70 bg-background px-3 py-2 sm:px-4">
          <Button size="lg" className="rounded-full bg-brand px-4 text-brand-foreground hover:bg-brand/85" onClick={() => generate(harmony)}>
            <Shuffle /> Generate
            <kbd className="ms-1 hidden rounded bg-brand-foreground/20 px-1.5 py-px font-mono text-[10px] font-medium sm:inline">{t("Space")}</kbd>
          </Button>
          <Select dir={rtl() ? "rtl" : "ltr"} value={harmony} onValueChange={(v) => setHarmony(v as HarmonyId)}>
            <SelectTrigger className="min-w-48 max-w-full" aria-label="Harmony mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HARMONIES.map((h) => (
                <SelectItem key={h.id} value={h.id}>
                  <span translate="no">{t(h.label)}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            disabled={colors.length >= MAX_COLORS}
            onClick={() => add()}
            aria-label={`Add a colour (${colors.length} of ${MAX_COLORS})`}
          >
            <Plus /> Add colour
          </Button>
          <span className="text-xs text-muted-foreground tabular" aria-hidden="true">
            {colors.length}/{MAX_COLORS}
          </span>
          <div className="ms-auto flex max-w-full items-center gap-2">
            <VisionSelect value={vision} onChange={setVision} />
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          Palette: {colors.map((c) => c.toUpperCase()).join(", ")}
        </p>
        <PaletteColumns palette={palette} vision={vision} />
      </TabsContent>

      <TabsContent value="image" forceMount className="min-h-0 flex-1 overflow-y-auto outline-none data-[state=inactive]:hidden">
        <ImagePanel
          active={tab === "image"}
          defaultCount={colors.length}
          onUsePalette={(next) => applyColors(next, "Image colours loaded into the palette")}
        />
      </TabsContent>

      <TabsContent value="scale" className="min-h-0 flex-1 overflow-y-auto outline-none">
        <ScalePanel colors={colors} onUsePalette={(next) => applyColors(next, "Scale steps loaded into the palette")} />
      </TabsContent>

      <TabsContent value="contrast" className="min-h-0 flex-1 overflow-y-auto outline-none">
        <ContrastPanel colors={colors} />
      </TabsContent>

      <TabsContent value="vision" className="min-h-0 flex-1 overflow-y-auto outline-none">
        <VisionPanel colors={colors} />
      </TabsContent>

      <TabsContent value="preview" className="min-h-0 flex-1 overflow-y-auto outline-none">
        <PreviewPanel colors={colors} vision={vision} visionControl={<VisionSelect value={vision} onChange={setVision} />} />
      </TabsContent>

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} colors={colors} />
      <SavedSheet
        open={savedOpen}
        onOpenChange={setSavedOpen}
        colors={colors}
        onLoad={(next) => {
          replaceAll(next);
          changeTab("palette");
        }}
      />
    </Tabs>
  );
}

/** Static markup shown until the client takes over (and to visitors without JavaScript). */
function LabSkeleton() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center border-b border-border/70 px-3 sm:px-4">
        <Logo />
        <span className="ml-auto text-sm text-muted-foreground">Loading the generator…</span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row" aria-hidden="true">
        {DEFAULT_PALETTE.map((c) => (
          <div key={c} className="flex-1" style={{ background: c }} />
        ))}
      </div>
      <noscript>
        <p className="p-4 text-center text-sm">PaletteLab needs JavaScript, because every colour is calculated in your browser.</p>
      </noscript>
    </div>
  );
}

export function Lab() {
  const ready = useClientReady();
  return ready ? <LabInner /> : <LabSkeleton />;
}
