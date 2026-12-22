import { locale } from "@/i18n";

/** "teal and rose", the way the language on screen puts it. */
export const together = (names: readonly string[]): string => new Intl.ListFormat(locale(), { type: "conjunction" }).format(names);
