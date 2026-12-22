"use client";
import { GripVertical, Plus, SlidersHorizontal, X } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { ColumnLabel, CopyColumn, LockColumn, useNearColumn } from "@/components/field/column";
import { rtl, t } from "@/i18n";
import { copyColour, removeColour } from "@/lib/bench/actions";
import { eyes, pair } from "@/lib/bench/state";
import { mixColour, openTool, useMixedColour } from "@/lib/bench/tool";
import { contrastRatio, formatRatio, WCAG, wcagLevel } from "@/lib/color/contrast";
import { formatColor, type Notation } from "@/lib/color/convert";
import { simulate } from "@/lib/color/cvd";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { byKeyboard, focusSoon, single } from "@/lib/clicks";
import { paint } from "@/lib/palette/paint";
import { palette, usePalette } from "@/lib/palette/store";
import { forward, written } from "@/lib/words";
import { useLocale } from "@/use-locale";

const VALUES: Notation[] = ["rgb", "hsl", "oklch"];

/** Where a column is on its way to: `by` pixels from its place, over the place `to`. */
type Drag = { from: number; to: number; by: number; size: number; down: boolean };

/** The colours of the palette that can carry text on this one, written on it. */
function Readable({ ground }: { ground: string }) {
  const language = useLocale();
  const { swatches } = usePalette();
  const under = swatches.find(({ id }) => id === ground);
  if (!under) return null;
  const texts = swatches.map(({ id, hex }, index) => ({ id, hex, index, ratio: contrastRatio(hex, under.hex) })).filter(({ ratio }) => ratio >= WCAG.aaNormal);
  return (
    <div className="col-pairs">
      {texts.map(({ id, hex, index, ratio }) => {
        const words = t("Text {fg} on background {bg}: {ratio} to 1, {level}", { fg: written(hex), bg: written(under.hex), ratio: formatRatio(ratio, language), level: t(wcagLevel(ratio)) });
        return (
          <button
            key={id}
            type="button"
            data-sample="Aa"
            style={{ color: `var(--c${index})` }}
            aria-label={words}
            title={words}
            onClick={() => {
              pair.set({ text: id, ground, target: WCAG.aaNormal });
              openTool("contrast");
            }}
          />
        );
      })}
    </div>
  );
}

/** The palette of the workspace: every column with all that can be done to it. */
export function Board() {
  useLocale();
  const { swatches, colors, locks } = usePalette();
  const vision = eyes.use();
  const mixed = useMixedColour();
  const near = useNearColumn();
  const board = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** The same as `drag`, for the pointer, which moves faster than the page renders. */
  const live = useRef<Drag | null>(null);
  const count = swatches.length;
  const dragging = drag !== null;

  useEffect(() => {
    if (!dragging) return;
    const stop = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      live.current = null;
      setDrag(null);
    };
    window.addEventListener("keydown", stop, true);
    return () => window.removeEventListener("keydown", stop, true);
  }, [dragging]);

  const take = (event: PointerEvent<HTMLButtonElement>, from: number) => {
    const [one, two] = Array.from(board.current?.children ?? [], (column) => column.getBoundingClientRect());
    if (!one || !two || event.button > 0) return;
    // On a phone the columns are rows.
    const down = two.top > one.top + 1;
    const size = down ? one.height : one.width;
    const start = down ? event.clientY : event.clientX;
    const way = !down && rtl() ? -1 : 1;
    const handle = event.currentTarget;
    const show = (next: Drag | null) => {
      live.current = next;
      setDrag(next);
    };
    handle.setPointerCapture(event.pointerId);
    show({ from, to: from, by: 0, size, down });
    const follow = (moved: globalThis.PointerEvent) => {
      const by = (down ? moved.clientY : moved.clientX) - start;
      if (live.current) show({ ...live.current, by, to: Math.min(count - 1, Math.max(0, from + Math.round((way * by) / size))) });
    };
    const over = new AbortController();
    const drop = (ended: globalThis.PointerEvent) => {
      over.abort();
      const last = live.current;
      show(null);
      if (last && ended.type === "pointerup") palette.move(last.from, last.to);
    };
    const { signal } = over;
    handle.addEventListener("pointermove", follow, { signal });
    handle.addEventListener("pointerup", drop, { signal });
    handle.addEventListener("pointercancel", drop, { signal });
  };

  const nudge = (event: KeyboardEvent, from: number) => {
    const back = rtl() ? "ArrowRight" : "ArrowLeft";
    const on = rtl() ? "ArrowLeft" : "ArrowRight";
    const by = { [back]: -1, ArrowUp: -1, [on]: 1, ArrowDown: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    palette.move(from, from + by);
  };

  /** With `from`, the focus goes on to the same part of the column that takes the place of this one. */
  const removeAt = (index: number, from?: Element) => {
    const list = from?.closest(".board");
    const part = from?.matches(".col-remove") ? ".col-remove" : ".col-copy";
    removeColour(swatches[index].id, swatches[index].hex);
    if (!list) return;
    focusSoon(() => {
      const heir = list.children[Math.min(index, count - 2)];
      return heir?.querySelector<HTMLElement>(part) ?? heir?.querySelector<HTMLElement>(".col-copy");
    });
  };

  const shift = (index: number): string | undefined => {
    if (!drag) return undefined;
    const { from, to, by, size, down } = drag;
    const way = !down && rtl() ? -1 : 1;
    const off = index === from ? by : index > from && index <= to ? -size * way : index < from && index >= to ? size * way : 0;
    return down ? `translateY(${off}px)` : `translateX(${off}px)`;
  };

  // The columns can be shown as somebody else sees them. What is written on them stays true.
  const seen = vision === "normal" ? undefined : (paint(colors.map((hex) => simulate(hex, vision))) as CSSProperties);

  return (
    <ul ref={board} className="cols board field" aria-label={t("Palette colours")} style={seen} data-seen={seen ? "" : undefined} data-dragging={dragging ? "" : undefined}>
      {swatches.map(({ id, hex }, index) => {
        const value = written(hex);
        return (
          <li
            key={id}
            style={{ "--here": `var(--i${index})`, "--under": `var(--c${index})`, transform: shift(index) } as CSSProperties}
            data-held={drag?.from === index ? "" : undefined}
            data-mixed={mixed === id ? "" : undefined}
            {...near(id)}
            onKeyDown={(event) => {
              if (event.key !== "Delete" || event.repeat || count <= MIN_COLORS) return;
              event.preventDefault();
              removeAt(index, event.currentTarget);
            }}
          >
            <ColumnLabel hex={hex} />
            <CopyColumn hex={hex} onMix={mixed && mixed !== id ? () => mixColour(id) : undefined} />
            <div className="col-tools">
              <LockColumn id={id} hex={hex} locked={locks.has(id)} />
              <button type="button" aria-label={t("Edit {hex}", { hex: value })} title={t("Edit {hex}", { hex: value })} aria-expanded={mixed === id} onClick={() => mixColour(id)}>
                <SlidersHorizontal size={20} aria-hidden="true" />
              </button>
              <button type="button" className="col-grip" aria-label={t("Reorder {hex}. Drag, or use the arrow keys.", { hex: value })} title={t("Drag to reorder (or arrow keys)")} onPointerDown={(event) => take(event, index)} onKeyDown={(event) => nudge(event, index)}>
                <GripVertical size={20} aria-hidden="true" />
              </button>
              {count > MIN_COLORS ? (
                <button type="button" className="col-remove" aria-label={t("Remove {hex}", { hex: value })} title={t("Remove {hex}", { hex: value })} onClick={single((event) => removeAt(index, byKeyboard(event) ? event.currentTarget : undefined))}>
                  <X size={20} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <div className="col-values">
              <Readable ground={id} />
              {VALUES.map((notation) => {
                const code = formatColor(hex, notation);
                return (
                  <button
                    key={notation}
                    type="button"
                    className="hex"
                    translate="no"
                    aria-label={t("Copy {hex}", { hex: forward(code) })}
                    onClick={() => copyColour(code)}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
            {index > 0 && count < MAX_COLORS ? (
              <button type="button" className="seam" aria-label={t(`Add a colour between ${index} and ${index + 1}`)} title={t("Add a colour here")} onClick={single(() => palette.insert(index))}>
                <Plus size={22} aria-hidden="true" />
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
