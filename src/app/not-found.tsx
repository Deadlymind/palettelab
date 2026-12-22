import type { Metadata } from "next";
import Link from "next/link";
import { Header, SkipLink } from "@/components/site/header";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: { absolute: "Page not found · PaletteLab" },
  robots: { index: false },
};

/** The same columns, but the colour has left. */
export default function NotFound() {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1} className="lost">
        <div className="field grey">
          <h1 className="across">
            <span>Nothing here, not even colour</span>
          </h1>
        </div>
        <div className="plate lost-words">
          <p>This page could not be found. The link may be broken, or the page may have moved.</p>
          <div className="lost-buttons">
            <Link className="btn" href="/generator/">
              Open the generator
            </Link>
            <Link className="btn line" href="/">
              Home
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
