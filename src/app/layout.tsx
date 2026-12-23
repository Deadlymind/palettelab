import type { Metadata, Viewport } from "next";
import { Familjen_Grotesk } from "next/font/google";
import { Dress } from "@/components/site/dress";
import { Shell } from "@/components/site/shell";
import { DesignArrives } from "@/design/arrive";
import { Arrive } from "@/kit/Arrive";
import { siteConfig } from "@/lib/site";
import { LanguageRuntime } from "./language";
import "./language.css";
import "@/styles/base.css";
import "@/styles/field.css";
import "@/styles/site.css";

const familjen = Familjen_Grotesk({ variable: "--font-familjen", subsets: ["latin"], display: "swap" });

const title = `${siteConfig.name} — ${siteConfig.tagline}`;
const card = { url: "/social/en.png", width: 1200, height: 630, alt: "PaletteLab — free colour palette generator and contrast checker" };

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: title, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  applicationName: siteConfig.name,
  alternates: { canonical: "/" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/icons/apple.png" },
  openGraph: { type: "website", siteName: siteConfig.name, title, description: siteConfig.description, url: "/", images: [card] },
  twitter: { card: "summary_large_image", title, description: siteConfig.description, images: [card.url] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#17181a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={familjen.variable}>
      <head>
        <DesignArrives here="new" />
      </head>
      <body>
        <Arrive />
        <Dress />
        <Shell>{children}</Shell>
        <LanguageRuntime />
      </body>
    </html>
  );
}
