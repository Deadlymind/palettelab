import type { Metadata } from "next";
import Link from "next/link";
import { Band } from "@/components/site/band";
import { Footer } from "@/components/site/footer";
import { Header, SkipLink } from "@/components/site/header";
import { faqs } from "@/lib/faq";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers about PaletteLab, the free in-browser colour palette generator and contrast checker: privacy, harmony modes, OKLCH, WCAG contrast and its repair, colour-blindness simulation, colours from images and CSS, interface colours, exports and sharing.",
  alternates: { canonical: "/faq/" },
};

const questions = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

export default function Faq() {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1}>
        <Band>Frequently asked questions</Band>
        <div className="reading">
          {faqs.map(({ q, a }) => (
            <section className="qa" key={q}>
              <h2>{q}</h2>
              <p>{a}</p>
            </section>
          ))}
          <section className="qa last">
            <h2>Still curious?</h2>
            <div>
              <p>The fastest way to find out is to press the space bar a few times.</p>
              <Link className="btn" href="/generator/">
                Open the generator
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(questions).replace(/</g, "\\u003c") }} />
    </>
  );
}
