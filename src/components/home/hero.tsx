"use client";
import { Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Announcer } from "@/components/field/announcer";
import { Columns } from "@/components/field/columns";
import { t } from "@/i18n";
import { copy, useCommands } from "@/kit";
import { useFreeSpace, useOnScreen } from "@/lib/hooks";
import { shareUrl } from "@/lib/palette/share";
import { palette, usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";

/** The first screen is the product at work: the palette from edge to edge, with the headline set across it. */
export function Hero() {
  const language = useLocale();
  const { canUndo, canRedo, colors } = usePalette();
  const router = useRouter();
  const hero = useRef<HTMLElement>(null);
  const atHero = useOnScreen(hero, true);
  useFreeSpace();

  useCommands([
    { id: "generate", title: t("New palette"), group: t("Palette"), keys: "space", run: palette.generate, also: "generate random harmony" },
    { id: "undo", title: t("Undo"), group: t("Palette"), keys: "mod+z", run: palette.undo, when: canUndo },
    { id: "redo", title: t("Redo"), group: t("Palette"), keys: ["mod+shift+z", "mod+y"], run: palette.redo, when: canRedo },
    { id: "open", title: t("Open in the generator"), group: t("Palette"), run: () => router.push("/generator/") },
    { id: "share", title: t("Copy a link to this palette"), group: t("Palette"), run: () => void copy(shareUrl(colors, location.origin, language), t("Share link copied")) },
  ]);

  return (
    <>
      <section className="hero field" ref={hero}>
        <h1 className="across">
          <span>This page is a palette</span>
        </h1>
        <div className="plate intro">
          <p className="lead for-mouse">Press Space and it becomes another one. Lock the colours you like, see which pairs can be read, and take the result away as CSS, design tokens or a swatch file.</p>
          <p className="lead for-touch">Press the button and it becomes another one. Lock the colours you like, see which pairs can be read, and take the result away as CSS, design tokens or a swatch file.</p>
          <div className="intro-buttons">
            <Generate />
            <Link className="btn line" href="/generator/">
              Open in the generator
            </Link>
            {canUndo ? (
              <button type="button" className="icon-btn" aria-label={t("Undo")} title={t("Undo")} onClick={palette.undo}>
                <Undo2 size={22} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <p className="quiet hint for-mouse">Click a colour to copy it, press L to lock it.</p>
          <p className="quiet hint for-touch">Tap a colour to copy it, tap its lock to keep it.</p>
        </div>
        <Columns />
      </section>
      <div className="plate follow" data-on={atHero ? undefined : ""} inert={atHero}>
        <span className="field follow-colours" aria-hidden="true" />
        <Generate />
        <Link className="btn line" href="/generator/">
          Open in the generator
        </Link>
      </div>
      <Announcer />
    </>
  );
}

function Generate() {
  return (
    <button type="button" className="btn" onClick={palette.generate}>
      <span>New palette</span>
      <kbd>Space</kbd>
    </button>
  );
}
