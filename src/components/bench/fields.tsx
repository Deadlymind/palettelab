"use client";
import { Minus, Plus } from "lucide-react";
import { type CSSProperties, useId, useState } from "react";
import { t } from "@/i18n";
import { formatColor, type Notation } from "@/lib/color/convert";
import { colorName } from "@/lib/color/names";
import { parseAs, parseColor } from "@/lib/color/parse";

type TypedProps = {
  label: string;
  /** What stands in the field while nobody types. */
  value: string;
  /** Takes the text. False when it means nothing, or more than there is. */
  onType: (text: string) => boolean;
  /** Said below the field while that is so. */
  hint: string;
  inputMode?: "decimal" | "text";
  bare?: boolean;
  className?: string;
};

/** A field that keeps what somebody types as they type it, and tidies up once they leave. */
export function Typed({ label, value, onType, hint, inputMode = "text", bare = false, className = "" }: TypedProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [understood, setUnderstood] = useState(true);
  const id = useId();
  const wrong = draft !== null && !understood;
  return (
    <label className={`labelled ${className}`}>
      <span className={bare ? "unseen" : undefined}>{label}</span>
      <input
        className="entry num"
        dir="ltr"
        value={draft ?? value}
        inputMode={inputMode}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? id : undefined}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setDraft(event.target.value);
          setUnderstood(onType(event.target.value));
        }}
        onBlur={() => {
          setDraft(null);
          setUnderstood(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
      {wrong ? (
        <span className="hint" id={id} role="status">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

/** A colour in any notation that CSS knows. */
export function ColourField({ label, hex, notation = "hex", onPick, bare, className }: { label: string; hex: string; notation?: Notation; onPick: (hex: string) => void; bare?: boolean; className?: string }) {
  return (
    <Typed
      label={label}
      bare={bare}
      className={className}
      value={formatColor(hex, notation)}
      hint={t("Not a colour yet. Try #0F6E74, teal or rgb(15 110 116).")}
      onType={(text) => {
        const found = notation === "hex" ? parseColor(text) : parseAs(text, notation);
        if (found && found !== hex) onPick(found);
        return found !== null;
      }}
    />
  );
}

const readNumber = (text: string): number | null => {
  // Somebody who writes numbers with a comma types one here too.
  const value = Number(text.trim().replace(/[%°]$/, "").replace(",", ".").replace("−", "-"));
  return text.trim() && Number.isFinite(value) ? value : null;
};

type SlideProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Digits after the point. */
  digits: number;
  onSlide: (value: number) => void;
  /** The colours along the way, as a background. */
  track: string;
};

/** A slider as wide as the drawer: the track is made of the colours it leads to. */
export function Slide({ label, value, min, max, step, digits, onSlide, track }: SlideProps) {
  const shown = value.toFixed(digits);
  const take = (next: number) => onSlide(Math.min(max, Math.max(min, next)));
  return (
    <div className="slide">
      <span aria-hidden="true">{label}</span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ "--track": track } as CSSProperties} onChange={(event) => take(event.target.valueAsNumber)} />
      <Typed
        bare
        label={label}
        value={shown}
        inputMode="decimal"
        hint={t("A number from {min} to {max}", { min, max })}
        onType={(text) => {
          const next = readNumber(text);
          if (next === null) return false;
          take(next);
          return next >= min && next <= max;
        }}
      />
    </div>
  );
}

/** How many colours, with a button on either side. */
export function Stepper({ label, value, min, max, less, more, onLess, onMore }: { label: string; value: number; min: number; max: number; less: string; more: string; onLess: () => void; onMore: () => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="icon-btn" aria-label={less} title={value <= min ? t("A palette has at least {count} colours", { count: min }) : less} disabled={value <= min} onClick={onLess}>
        <Minus size={20} aria-hidden="true" />
      </button>
      <span className="num" aria-live="polite">
        <b>{value}</b> <span className="stepper-word">{label}</span>
      </span>
      <button type="button" className="icon-btn" aria-label={more} title={value >= max ? t("A palette has at most {count} colours", { count: max }) : more} disabled={value >= max} onClick={onMore}>
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

/** One of the palette's colours, or any other one typed beside them. */
export function PickColour({ label, colors, hex, onPick }: { label: string; colors: readonly string[]; hex: string; onPick: (hex: string, index: number | null) => void }) {
  const group = useId();
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div className="pick-both">
        <div className="pick-row">
          {colors.map((color, index) => (
            <label key={index} style={{ background: color, color: `var(--i${index})` }} title={colorName(color)}>
              <input type="radio" className="unseen" name={group} checked={colors.indexOf(hex) === index} aria-label={`${color.toUpperCase()}, ${colorName(color)}`} onChange={() => onPick(color, index)} />
            </label>
          ))}
        </div>
        <div className="pick-field">
          <span className="pick-chip" style={{ background: hex }} aria-hidden="true" />
          <ColourField bare label={label} hex={hex} onPick={(next) => onPick(next, null)} />
        </div>
      </div>
    </fieldset>
  );
}
