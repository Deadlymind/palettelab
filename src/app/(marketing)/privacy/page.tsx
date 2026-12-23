import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { DesignNote } from "@/design/DesignSwitch";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "PaletteLab generates palettes and analyses images entirely in your browser. No uploads, no accounts, no database and no tracking.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
  {
    title: "The short version",
    body: [
      "PaletteLab never receives your palettes or your images. Every colour is calculated, and every image is analysed, by code running inside your own browser tab. We have no servers that process data, no database and no user accounts.",
    ],
  },
  {
    title: "What happens to your images",
    body: [
      "When you choose, drop or paste an image, your browser reads it from your device and draws it on an in-memory canvas so its colours can be sampled. The image stays in your tab's memory only while the generator is open. It is not uploaded, stored or shared, and closing or reloading the tab discards it.",
      "Your original file is never modified.",
    ],
  },
  {
    title: "Shared links",
    body: [
      "The palette you are working on is written into the part of the address after the # sign, for example #p=1f2a44-5b4fe9. Browsers do not send that part of an address to any server, so opening or sharing a link does not reveal your colours to the host. Anyone you give the link to can, of course, see the palette in it.",
    ],
  },
  {
    title: "Data we collect",
    body: [
      "PaletteLab does not collect, store or transmit your palettes, your images, their file names, or any personal information.",
      "The site is delivered as static files. Like any website, the hosting provider that serves those files may keep standard technical access logs (such as IP address, browser type and time of request) for security and reliability. These logs never contain your colours or images.",
    ],
  },
  {
    title: "Cookies and local storage",
    body: [
      "PaletteLab does not use tracking or advertising cookies. Your browser stores your language and theme preferences, your most recent palette and any palettes you save on this device. You can remove them at any time by clearing this site's data in your browser settings.",
    ],
  },
  {
    title: "Third parties",
    body: [
      "No third-party analytics, advertising or tracking scripts are loaded by the application. Fonts are bundled with the site at build time rather than requested from a font service while you browse.",
    ],
  },
  {
    title: "Working offline",
    body: [
      "Once the generator has loaded you can disconnect from the internet and keep working. This is a simple way to verify that nothing is sent anywhere.",
    ],
  },
  {
    title: "Changes to this policy",
    body: ["If this policy changes, the updated version will be published on this page with a new revision date."],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="text-sm font-medium text-brand">Privacy</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: December 18, 2026</p>
      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 p-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />
        <p className="text-[15px]">
          <strong>Your colours and images stay on your device.</strong> PaletteLab has no backend: it cannot see, store
          or share what you make.
        </p>
      </div>
      <div className="mt-10 space-y-10">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-xl font-semibold tracking-tight">{s.title}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.title === "Cookies and local storage" ? <DesignNote /> : null}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
