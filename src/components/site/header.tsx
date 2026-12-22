"use client";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMenu } from "@/app/language";
import { LoadoutButton } from "@/kit";
import { pages } from "@/lib/site";
import { closeFlyout, Flyout } from "./flyout";
import { ThemeButton } from "./theme-button";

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
        <img src="/icon.svg" alt="" width={32} height={32} />
        PaletteLab
      </Link>
      <div className="plate tools">
        <nav aria-label="Main">{links()}</nav>
        <LanguageMenu />
        <ThemeButton />
        <Flyout className="icon-btn menu-btn" label="Menu" title="Menu" button={<Menu size={22} aria-hidden="true" />}>
          <nav aria-label="Main">{links("choice")}</nav>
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
