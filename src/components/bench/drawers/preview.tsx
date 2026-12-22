"use client";
import { RefreshCw } from "lucide-react";
import { type CSSProperties, useState } from "react";
import { Book } from "@/components/art/book";
import { Chart } from "@/components/art/chart";
import { Phone } from "@/components/art/phone";
import { Poster } from "@/components/art/poster";
import { t } from "@/i18n";
import { eyes } from "@/lib/bench/state";
import { simulate } from "@/lib/color/cvd";
import { paint } from "@/lib/palette/paint";
import { usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { Drawer } from "../drawer";
import { EyesSelect } from "./vision";

const FIELDS = ["--dark", "--loud", "--mid", "--soft", "--light"];
const PARTS = ["", "-ink", "-1", "-2", "-3", "-4", "-1-ink", "-2-ink", "-3-ink", "-4-ink"];

/** The same colours in other places: every work of art moves on to the next of the five fields. */
function turned(values: Record<string, string>, by: number): Record<string, string> {
  const next = { ...values };
  FIELDS.forEach((field, index) => {
    const from = FIELDS[(index + by) % FIELDS.length];
    for (const part of PARTS) next[field + part] = values[from + part];
  });
  return next;
}

export function PreviewDrawer() {
  useLocale();
  const { colors } = usePalette();
  const vision = eyes.use();
  const [turn, setTurn] = useState(0);
  const values = turned(paint(colors.map((hex) => simulate(hex, vision))), turn);
  return (
    <Drawer
      title="Preview"
      about="Four jobs for a made-up pool, all in these colours."
      className="preview-drawer"
      controls={
        <>
          <EyesSelect />
          <button type="button" className="btn line" onClick={() => setTurn((turn + 1) % FIELDS.length)}>
            <RefreshCw size={18} aria-hidden="true" />
            Swap the colours around
          </button>
        </>
      }
    >
      <div className="gallery" style={values as CSSProperties} role="group" aria-label={t("Preview")} tabIndex={0}>
        <div className="gallery-poster" role="img" aria-label={t("A poster for a night at the pool, in the colours of the palette")}>
          <Poster />
        </div>
        <div className="gallery-phone" role="img" aria-label={t("An app for booking a lane, in the colours of the palette")}>
          <Phone />
        </div>
        <div className="gallery-book" role="img" aria-label={t("A book cover, in the colours of the palette")}>
          <Book />
        </div>
        <div className="gallery-chart" role="img" aria-label={t("A chart of who comes to the pool at which hour, in the colours of the palette")}>
          <Chart />
        </div>
      </div>
    </Drawer>
  );
}
