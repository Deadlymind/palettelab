import type { Metadata } from "next";
import { Band } from "@/components/site/band";
import { Footer } from "@/components/site/footer";
import { Header, SkipLink } from "@/components/site/header";
import { SavedWork } from "@/components/site/saved-work";
import { DesignNote } from "@/design/DesignSwitch";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "PaletteLab generates palettes and analyses images entirely in your browser. No uploads, no accounts, no database and no tracking.",
  alternates: { canonical: "/privacy/" },
};

/** `design` for the note about the button that changes the design: it belongs to what the browser keeps. */
const sections: { title: string; body: string[]; design?: boolean }[] = [
  {
    title: "The short version",
    body: ["PaletteLab never receives your palettes or your images. Every colour is calculated, and every image is analysed, by code running inside your own browser tab. We have no servers that process data, no database and no user accounts."],
  },
  {
    title: "What this browser keeps",
    body: [
      "So that your work is still there tomorrow, this browser stores the palette on screen with its name and locks, the last twenty palettes, and the library you save yourself. It also remembers your language, your theme and which harmony you chose last. All of it stays on this device.",
      "The buttons above delete the palette, the last twenty and the library, in both designs of this app. Clearing the data of this site in your browser settings removes everything.",
    ],
    design: true,
  },
  {
    title: "What happens to your images and files",
    body: [
      "When you choose, drop or paste an image, your browser reads it from your device and draws it on an in-memory canvas so its colours can be sampled. The image stays in the memory of this tab. It is not uploaded or stored, and closing or reloading the tab discards it. Style sheets, swatch files and pasted text are read the same way.",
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
    title: "Other Loadout apps",
    body: ["When you open a file in another Loadout app, it goes straight from this tab to the new one. It does not pass through a server."],
  },
  {
    title: "Data we collect",
    body: [
      "Your palettes, your images and their file names never reach us, and we ask for no personal information.",
      "The site is delivered as static files. Like any website, the hosting provider that serves those files may keep standard technical access logs (such as IP address, browser type and time of request) for security and reliability. These logs never contain your colours or images.",
    ],
  },
  {
    title: "Third parties",
    body: ["No third-party analytics, advertising or tracking scripts are loaded by the application. Fonts are bundled with the site at build time rather than requested from a font service while you browse."],
  },
  {
    title: "Working offline",
    body: ["Once the generator has loaded you can disconnect from the internet and keep working. This is a simple way to verify that nothing is sent anywhere."],
  },
  {
    title: "Changes to this policy",
    body: ["If this policy changes, the updated version will be published on this page with a new revision date.", "Last updated: 23 December 2026"],
  },
];

export default function Privacy() {
  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1}>
        <Band>Your colours stay yours</Band>
        <div className="reading">
          <SavedWork />
          {sections.map(({ title, body, design }) => (
            <section className="qa" key={title}>
              <h2>{title}</h2>
              <div>
                {body.map((text) => (
                  <p key={text}>{text}</p>
                ))}
                {design ? <DesignNote /> : null}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
