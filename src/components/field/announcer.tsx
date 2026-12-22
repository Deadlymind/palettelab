"use client";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { colorName } from "@/lib/color/names";
import { palette, usePalette } from "@/lib/palette/store";
import { together } from "@/lib/words";

/** Tells screen readers which colours came, once somebody has stopped pressing Space for a moment. */
export function Announcer() {
  const { colors } = usePalette();
  const [first] = useState(() => palette.get().colors);
  const [text, setText] = useState("");
  useEffect(() => {
    if (colors === first) return;
    const timer = setTimeout(() => setText(t("Palette: {colors}", { colors: together(colors.map(colorName)) })), 700);
    return () => clearTimeout(timer);
  }, [colors, first]);
  return (
    <p className="unseen" role="status">
      {text}
    </p>
  );
}
