"use client";
import { X } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { useCommands } from "@/kit";
import { justRose, openTool } from "@/lib/bench/tool";

type Props = {
  title: ReactNode;
  /** One sentence on what this is for. */
  about?: ReactNode;
  /** Controls that belong to the whole drawer, beside its title. */
  controls?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** Rises from below over the palette, which stays in view. Not a dialog: everything around it keeps working. */
export function Drawer({ title, about, controls, className = "", children }: Props) {
  const drawer = useRef<HTMLElement>(null);
  const [rises] = useState(justRose);
  useCommands([{ id: "close", title: t("Close the drawer"), group: t("Tools"), keys: "escape", run: () => openTool(null), whileWriting: true, onlyKeys: true }]);

  useLayoutEffect(() => {
    const opener = document.activeElement;
    const own = drawer.current;
    // Somebody on the keyboard goes along with what they opened, and back again afterwards.
    if (opener instanceof HTMLElement && opener.matches(":focus-visible")) own?.focus({ preventScroll: true });
    // In a low window it does not lie over the palette but below it, and the page scrolls: see workspace.css.
    if (window.matchMedia("(max-height: 500px)").matches) own?.scrollIntoView({ block: "start" });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected && own?.contains(document.activeElement)) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <section ref={drawer} className={`drawer ${className}`} data-rises={rises || undefined} aria-labelledby="drawer-title" tabIndex={-1}>
      <header className="drawer-head">
        <div className="drawer-top">
          <div className="drawer-words">
            <h2 id="drawer-title">{title}</h2>
            {about ? <p>{about}</p> : null}
          </div>
          {controls ? <div className="drawer-controls">{controls}</div> : null}
        </div>
        <button type="button" className="icon-btn" aria-label={t("Close")} title={t("Close")} onClick={() => openTool(null)}>
          <X size={24} aria-hidden="true" />
        </button>
      </header>
      <div className="drawer-body">{children}</div>
    </section>
  );
}
