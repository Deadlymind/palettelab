import Link from "next/link";
import { siteConfig } from "@/lib/site";

export function Footer() {
  return (
    <footer className="foot">
      <p>
        <strong>Your colours and images stay on your device.</strong>
      </p>
      <nav aria-label="Footer">
        <Link href="/generator/">Generator</Link>
        <Link href="/faq/">FAQ</Link>
        <Link href="/privacy/">Privacy</Link>
        <a href={siteConfig.source}>Source on GitHub</a>
        <a href={siteConfig.loadout} translate="no">
          Loadout
        </a>
      </nav>
    </footer>
  );
}
