import type { Metadata } from "next";
import { Eyes } from "@/components/home/eyes";
import { Hero } from "@/components/home/hero";
import { Pairs } from "@/components/home/pairs";
import { Take } from "@/components/home/take";
import { Wall } from "@/components/home/wall";
import { Footer } from "@/components/site/footer";
import { Header, SkipLink } from "@/components/site/header";
import { siteConfig } from "@/lib/site";
import "@/styles/art.css";
import "@/styles/columns.css";
import "@/styles/home.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** For search engines: what this is, and that it costs nothing. */
const app = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.name,
  url: `${siteConfig.url}/`,
  description: siteConfig.description,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Home() {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Wall />
        <Pairs />
        <Eyes />
        <Take />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app).replace(/</g, "\\u003c") }} />
    </>
  );
}
