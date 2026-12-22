"use client";
import { ThemeProvider } from "next-themes";
import { type ReactNode, useEffect } from "react";
import { Kit } from "@/kit";
import { dressPage } from "@/lib/palette/store";
import { pages } from "@/lib/site";

const all = [{ href: "/", title: "Home" }, ...pages, { href: "/privacy/", title: "Privacy" }];

/** What every page has around it: the theme, the palette, and the parts that all Loadout apps share. */
export function Shell({ children }: { children: ReactNode }) {
  useEffect(dressPage, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      <Kit app="palettelab" pages={all} />
    </ThemeProvider>
  );
}
