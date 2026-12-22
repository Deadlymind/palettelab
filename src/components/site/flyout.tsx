"use client";
import { type ReactNode, useId, useRef } from "react";

type Props = {
  /** Name of the button when it shows only an icon. */
  label?: string;
  button: ReactNode;
  className?: string;
  /** Name of the sheet, for screen readers. */
  title: string;
  children: ReactNode;
};

/** A button with a sheet beside it. The browser closes the sheet on Escape and on a click elsewhere. */
export function Flyout({ label, button, className, title, children }: Props) {
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const place = () => {
    const box = opener.current?.getBoundingClientRect();
    const element = sheet.current;
    if (!box || !element) return;
    const { innerWidth: width, innerHeight: height } = window;
    const { style } = element;
    // Below the button, or above it when the button sits at the bottom of the window.
    const below = box.top < height / 2;
    style.top = below ? `${box.bottom}px` : "auto";
    style.bottom = below ? "auto" : `${height - box.top}px`;
    style.maxHeight = `${(below ? height - box.bottom : box.top) - 8}px`;
    // It hangs from the side of the button that is closer to the edge of the window.
    const fromRight = box.left + box.width / 2 > width / 2;
    style.left = fromRight ? "auto" : `${Math.max(0, box.left)}px`;
    style.right = fromRight ? `${Math.max(0, width - box.right)}px` : "auto";
  };

  return (
    <>
      <button ref={opener} type="button" className={className} popoverTarget={id} aria-label={label} title={label} aria-haspopup="dialog">
        {button}
      </button>
      <div
        ref={sheet}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={title}
        className="flyout"
        onBeforeToggle={(event) => {
          if (event.newState === "open") place();
        }}
      >
        {children}
      </div>
    </>
  );
}

/** Closes the sheet that contains this element. */
export function closeFlyout(element: Element): void {
  element.closest<HTMLElement>("[popover]")?.hidePopover();
}
