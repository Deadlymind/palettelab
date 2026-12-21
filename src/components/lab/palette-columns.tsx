"use client";

import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Copy, GripVertical, Lock, LockOpen, Plus, SlidersHorizontal, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { readableOn } from "@/lib/color/contrast";
import { simulate, type VisionId } from "@/lib/color/cvd";
import { MAX_COLORS, MIN_COLORS } from "@/lib/color/harmony";
import { colorName } from "@/lib/color/names";
import { cn } from "@/lib/utils";
import { ColorPopover } from "./color-picker";
import { copyText } from "./helpers";
import type { PaletteApi } from "./use-palette";

function ColumnButton({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          translate="no"
          aria-label={label}
          className={cn(
            "flex size-9 items-center justify-center rounded-full outline-none transition-colors hover:bg-current/15 focus-visible:bg-current/15 focus-visible:ring-2 focus-visible:ring-current disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-[18px]",
            className,
          )}
          {...props}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent translate="no">{label}</TooltipContent>
    </Tooltip>
  );
}

export function PaletteColumns({ palette, vision }: { palette: PaletteApi; vision: VisionId }) {
  useLocale();
  const { swatches, locked, setColor, remove, move, add, toggleLock } = palette;
  const container = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const focusAfterMove = useRef<string | null>(null);
  const count = swatches.length;

  // Reordering moves DOM nodes, which can drop focus: put it back on the handle that was used.
  useEffect(() => {
    const id = focusAfterMove.current;
    if (!id) return;
    focusAfterMove.current = null;
    container.current?.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus();
  }, [swatches]);

  const indexAt = (clientX: number, clientY: number) => {
    const cols = Array.from(container.current?.querySelectorAll<HTMLElement>("[data-col]") ?? []);
    if (cols.length === 0) return -1;
    const first = cols[0].getBoundingClientRect();
    const last = cols[cols.length - 1].getBoundingClientRect();
    const horizontal = Math.abs(last.left - first.left) > Math.abs(last.top - first.top);
    for (let i = 0; i < cols.length; i++) {
      const r = cols[i].getBoundingClientRect();
      const inside = horizontal ? clientX >= r.left && clientX < r.right : clientY >= r.top && clientY < r.bottom;
      if (inside) return i;
    }
    const before = horizontal
      ? (first.left > last.left ? clientX >= first.right : clientX < first.left)
      : clientY < first.top;
    return before ? 0 : cols.length - 1;
  };

  const startDrag = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setDragId(id);
    const key = `drag:${id}:${Date.now()}`;
    const onMove = (ev: PointerEvent) => {
      const cols = Array.from(container.current?.querySelectorAll<HTMLElement>("[data-col]") ?? []);
      const from = cols.findIndex((el) => el.dataset.col === id);
      const to = indexAt(ev.clientX, ev.clientY);
      if (from >= 0 && to >= 0 && from !== to) move(from, to, key);
    };
    const stop = () => {
      setDragId(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onHandleKey = (e: KeyboardEvent<HTMLButtonElement>, id: string, index: number) => {
    const back = e.key === (rtl() ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp";
    const forward = e.key === (rtl() ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown";
    if (!back && !forward) return;
    e.preventDefault();
    const to = index + (back ? -1 : 1);
    if (to < 0 || to >= count) return;
    focusAfterMove.current = id;
    move(index, to);
  };

  return (
    <div
      ref={container}
      role="list"
      aria-label="Palette colours"
      className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden", dragId && "cursor-grabbing select-none")}
    >
      {swatches.map((s, i) => {
        const shown = simulate(s.hex, vision);
        const fg = readableOn(shown);
        const isLocked = locked.has(s.id);
        const hex = s.hex.toUpperCase();
        const name = colorName(s.hex);
        const description = t("Colour {index} of {count}: {hex}, {name}", { index: i + 1, count, hex, name });
        const editLabel = t("Edit {hex}", { hex });
        return (
          <div
            key={s.id}
            data-col={s.id}
            role="listitem"
            aria-label={isLocked ? t("{description}, locked", { description }) : description}
            className={cn(
              "group relative flex min-h-[4.5rem] flex-1 basis-0 items-center justify-between gap-2 px-3 transition-[background-color,box-shadow] duration-200 md:min-h-0 md:min-w-0 md:flex-col md:justify-end md:px-1 md:pb-8",
              dragId === s.id && "z-20 shadow-[0_0_0_3px_var(--foreground),0_18px_40px_rgb(0_0_0/0.35)]",
            )}
            style={{ backgroundColor: shown, color: fg }}
          >
            <div
              className={cn(
                "order-2 flex shrink-0 items-center transition-opacity md:order-1 md:mb-4 md:flex-col md:gap-1",
                "md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100",
                (dragId === s.id || isLocked) && "md:opacity-100",
              )}
            >
              <ColumnButton label={t("Remove {hex}", { hex })} disabled={count <= MIN_COLORS} onClick={() => remove(s.id)} className="max-md:hidden">
                <X />
              </ColumnButton>
              <ColumnButton label={t("Copy {hex}", { hex })} onClick={() => copyText(hex, "Copied {hex}", { hex })} className="max-md:hidden">
                <Copy />
              </ColumnButton>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    data-handle={s.id}
                    aria-label={t("Reorder {hex}. Drag, or use the arrow keys.", { hex })}
                    onPointerDown={(e) => startDrag(e, s.id)}
                    onKeyDown={(e) => onHandleKey(e, s.id, i)}
                    className="flex size-9 cursor-grab touch-none items-center justify-center rounded-full outline-none hover:bg-current/15 focus-visible:bg-current/15 focus-visible:ring-2 focus-visible:ring-current active:cursor-grabbing [&_svg]:size-[18px]"
                  >
                    <GripVertical />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Drag to reorder (or arrow keys)</TooltipContent>
              </Tooltip>
              <ColorPopover value={s.hex} onChange={(next) => setColor(s.id, next, `edit:${s.id}`)}>
                <button
                  type="button"
                  aria-label={editLabel}
                  title={editLabel}
                  className="flex size-9 items-center justify-center rounded-full outline-none hover:bg-current/15 focus-visible:bg-current/15 focus-visible:ring-2 focus-visible:ring-current aria-expanded:bg-current/15 [&_svg]:size-[18px]"
                >
                  <SlidersHorizontal />
                </button>
              </ColorPopover>
              <ColumnButton
                label={isLocked ? t("Unlock {hex}", { hex }) : t("Lock {hex}", { hex })}
                aria-pressed={isLocked}
                onClick={() => toggleLock(s.id)}
              >
                {isLocked ? <Lock /> : <LockOpen className="opacity-70" />}
              </ColumnButton>
              <ColumnButton label={t("Remove {hex}", { hex })} disabled={count <= MIN_COLORS} onClick={() => remove(s.id)} className="md:hidden">
                <X />
              </ColumnButton>
            </div>

            <div className="order-1 flex min-w-0 flex-col items-start md:order-2 md:w-full md:items-center">
              <button
                type="button"
                onClick={() => copyText(hex, "Copied {hex}", { hex })}
                aria-label={t("Copy {hex}", { hex })}
                title="Click to copy"
                className={cn(
                  "max-w-full truncate rounded-md px-1.5 py-0.5 font-mono font-semibold tracking-tight outline-none hover:bg-current/15 focus-visible:ring-2 focus-visible:ring-current",
                  count > 7 ? "text-base lg:text-lg" : "text-lg md:text-xl lg:text-2xl",
                )}
              >
                {hex.slice(1)}
              </button>
              <span translate="no" title={name} className="max-w-full truncate px-1.5 text-xs opacity-75">{name}</span>
            </div>

            {i < count - 1 && count < MAX_COLORS && (
              <button
                type="button"
                aria-label={`Add a colour between ${i + 1} and ${i + 2}`}
                title="Add a colour here"
                onClick={() => add(i)}
                className="absolute bottom-0 left-1/2 z-10 flex size-8 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full bg-background text-foreground opacity-0 shadow-md ring-1 ring-foreground/10 outline-none transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring md:top-1/2 md:right-0 md:bottom-auto md:left-auto md:translate-x-1/2 md:-translate-y-1/2 rtl:md:left-0 rtl:md:right-auto rtl:md:-translate-x-1/2 [&_svg]:size-4"
              >
                <Plus />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
