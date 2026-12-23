"use client";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { LanguageMenu } from "@/app/language";
import { DesignSwitch } from "@/design/DesignSwitch";
import { LoadoutButton } from "@/kit";
import { leaveForClassic } from "@/lib/palette/store";
import { pages } from "@/lib/site";
import { closeFlyout, Flyout } from "./flyout";
import { ThemeButton } from "./theme-button";

/** The design button takes the address along as it is, and in the generator that holds the palette. */
const leaving = ({ target, ctrlKey, metaKey, shiftKey, altKey }: MouseEvent) => {
  if (target instanceof Element && target.closest("[data-design]")) leaveForClassic(ctrlKey || metaKey || shiftKey || altKey);
};

/** Two plates in the upper corners, on every page the same. Between them the colours run to the edge. */
export function Header() {
  const here = usePathname();
  const links = (className?: string) =>
    pages.map(({ href, title }) => (
      <Link key={href} href={href} className={className} aria-current={here === href ? "page" : undefined} onClick={(event) => closeFlyout(event.currentTarget)}>
        {title}
      </Link>
    ));
  return (
    <header className="head">
      <Link href="/" className="plate mark" translate="no">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG that is its own best size */}
        <img src="/kit/icons/palettelab.svg" alt="" width={32} height={32} />
        PaletteLab
      </Link>
      <div className="plate tools" onClickCapture={leaving}>
        <nav aria-label="Main">{links()}</nav>
        <DesignSwitch here="new" />
        <LanguageMenu />
        <ThemeButton />
        <Flyout className="icon-btn menu-btn" label="Menu" title="Menu" button={<Menu size={22} aria-hidden="true" />}>
          <nav aria-label="Main">{links("choice")}</nav>
          <DesignSwitch here="new" row className="choice" />
        </Flyout>
        <LoadoutButton />
      </div>
    </header>
  );
}

export function SkipLink() {
  return (
    <a className="skip" href="#main">
      Skip to the content
    </a>
  );
}
