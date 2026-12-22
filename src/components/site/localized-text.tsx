"use client";

import { t } from "@/i18n";
import { formatRatio } from "@/lib/color/contrast";
import { useLocale } from "@/use-locale";

export function LocalizedRatio({ ratio }: { ratio: number }) {
  const lang = useLocale();
  return <span translate="no">{formatRatio(ratio, lang)}:1</span>;
}

/** For text outside the DOM translator, such as a keycap or a toast with live values. */
export function LocalizedText({ message, values }: { message: string; values?: Record<string, string | number> }) {
  useLocale();
  return <span translate="no">{t(message, values)}</span>;
}
