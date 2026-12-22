import { locale, rtl, t } from "@/i18n";
import { colorName } from "@/lib/color/names";

/** A value such as rgb(61 17 69) inside a sentence: from left to right, also where the sentence runs the other way. */
export const forward = (value: string): string => (rtl() ? `\u2066${value}\u2069` : value);
/** The same for a hex value, as people write it. */
export const written = (hex: string): string => forward(hex.toUpperCase());

/** Two colours by their names, with the values where both have the same name. */
export function namedPair(one: string, other: string): string {
  const names = [colorName(one), colorName(other)];
  return together(names[0] === names[1] ? [one, other].map((hex) => `${names[0]} ${written(hex)}`) : names);
}

/** "teal and rose", the way the language on screen puts it. */
export const together = (names: readonly string[]): string => new Intl.ListFormat(locale(), { type: "conjunction" }).format(names);

/** What a repair costs: the new colour could not be read any more with the ones in `lost`. */
export const cost = (hex: string, lost: readonly string[]): string =>
  lost.length > 3
    ? t("{hex} would no longer pass with {count} other colours.", { hex: written(hex), count: lost.length })
    : t("{hex} would no longer pass with {names}.", { hex: written(hex), names: together(lost.map(colorName)) });
