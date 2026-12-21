"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** For text outside the DOM translator, such as a keycap or a toast with live values. */
export function LocalizedText({ message, values }: { message: string; values?: Record<string, string | number> }) {
  useLocale();
  return <span translate="no">{t(message, values)}</span>;
}
