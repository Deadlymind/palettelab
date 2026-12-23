"use client";
import { type ReactNode, useCallback, useEffect } from "react";
import { Announcer } from "@/components/field/announcer";
import { t } from "@/i18n";
import { copy, isWriting, toast, useCommands, useIntake } from "@/kit";
import { bringText, keepPalette, takeFile } from "@/lib/bench/actions";
import { useClassicPalette } from "@/lib/bench/classic";
import { forgetPicture } from "@/lib/bench/picture";
import { eyes } from "@/lib/bench/state";
import { openTool, TOOLS, type ToolId, useTool } from "@/lib/bench/tool";
import { VISIONS } from "@/lib/color/cvd";
import { useFreeSpace } from "@/lib/hooks";
import { ACCEPTED } from "@/lib/palette/files";
import { newPalette } from "@/lib/palette/generate";
import { shareUrl } from "@/lib/palette/share";
import { followAddress, palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Board } from "./board";
import { Dock } from "./dock";
import { ColourDrawer } from "./drawers/colour";
import { ContrastDrawer } from "./drawers/contrast";
import { ExportDrawer } from "./drawers/export";
import { ImageDrawer } from "./drawers/image";
import { LibraryDrawer } from "./drawers/library";
import { PreviewDrawer } from "./drawers/preview";
import { RolesDrawer } from "./drawers/roles";
import { ScaleDrawer } from "./drawers/scale";
import { TextDrawer } from "./drawers/text";
import { VisionDrawer } from "./drawers/vision";
import { Strip } from "./strip";

/** `pick` asks for a file, of any kind that the generator opens. */
const DRAWERS: Record<ToolId, (pick: () => void) => ReactNode> = {
  colour: () => <ColourDrawer />,
  image: (pick) => <ImageDrawer onPick={pick} />,
  text: (pick) => <TextDrawer onPick={pick} />,
  scale: () => <ScaleDrawer />,
  contrast: () => <ContrastDrawer />,
  vision: () => <VisionDrawer />,
  preview: () => <PreviewDrawer />,
  roles: () => <RolesDrawer />,
  library: (pick) => <LibraryDrawer onPick={pick} />,
  export: () => <ExportDrawer />,
};

/** Palette on top, tools below. The drawers rise over the palette, so it is always in view. */
export function Workspace() {
  const language = useLocale();
  const { canUndo, canRedo, refused } = usePalette();
  const tool = useTool();
  const vision = eyes.use();
  useFreeSpace();

  const files = useCallback((list: File[]) => void takeFile(list[0]), []);
  const { pick, field } = useIntake({ accept: ACCEPTED, onFiles: files, dropText: t("Drop it to find its colours") });

  useClassicPalette();

  useEffect(
    () =>
      followAddress((back, by) => {
        toast(by === "classic" ? t("This palette comes from the classic design.") : t("This palette came with the link."), { id: "palette", action: { label: t("Back to mine"), onClick: back } });
      }),
    [],
  );
  // A picture stays in memory only while the generator is open, and with it the way back to one.
  useEffect(
    () => () => {
      forgetPicture();
      toast.dismiss("tool");
    },
    [],
  );
  useEffect(() => {
    if (refused) toast.error(t("This browser could not store the palette, so it is gone when you close the page. Copy its link or export it."), { id: "refused" });
  }, [refused]);

  // Text with colours in it can be pasted anywhere.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || isWriting(event.target) || event.clipboardData?.files.length) return;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!text.trim()) return;
      event.preventDefault();
      const nothing = bringText(text);
      if (nothing) toast(t("There are no colours in the text you pasted."), { id: "paste", description: nothing });
      else openTool("text");
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  useCommands([
    { id: "generate", title: t("New palette"), group: t("Palette"), keys: "space", run: newPalette, also: "generate random harmony" },
    { id: "undo", title: t("Undo"), group: t("Palette"), keys: "mod+z", run: palette.undo, when: canUndo, whileWriting: false },
    { id: "redo", title: t("Redo"), group: t("Palette"), keys: ["mod+shift+z", "mod+y"], run: palette.redo, when: canRedo, whileWriting: false },
    { id: "save", title: t("Save to the library"), group: t("Palette"), keys: "mod+s", run: keepPalette },
    { id: "file", title: t("Open a picture, a swatch file or a style sheet"), group: t("Palette"), keys: "mod+o", run: pick },
    { id: "share", title: t("Copy a link to this palette"), group: t("Palette"), run: () => void copy(shareUrl(palette.get().colors, location.origin, language), t("Share link copied")) },
    { id: "remove", title: t("Remove the colour that has the focus"), group: t("Palette"), keys: "delete" },
    ...[...TOOLS, { id: "export" as const, label: "Export" }].map(({ id, label }) => ({ id: `tool-${id}`, title: t(label), group: t("Tools"), run: () => openTool(id) })),
  ]);

  return (
    <main id="main" tabIndex={-1} className="ws" data-tool={tool ?? undefined}>
      <h1 className="unseen">Colour palette generator</h1>
      <Board />
      {tool ? DRAWERS[tool](pick) : null}
      <div className="ws-foot plate">
        {vision === "normal" ? null : (
          <p className="seen-as">
            <span>{t("The columns are shown as with {vision}", { vision: t(VISIONS.find(({ id }) => id === vision)?.label ?? "") })}</span>
            <button type="button" className="as-link" onClick={() => eyes.set("normal")}>
              Show the real colours
            </button>
          </p>
        )}
        <Strip />
        <Dock />
      </div>
      <Announcer />
      {field}
    </main>
  );
}
