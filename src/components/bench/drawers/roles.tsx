"use client";
import { Check, X } from "lucide-react";
import { type CSSProperties, useId, useState } from "react";
import { t } from "@/i18n";
import { resolve } from "@/lib/bench/refs";
import { leads, sheetSettings } from "@/lib/bench/state";
import { formatRatio } from "@/lib/color/contrast";
import { formatColor } from "@/lib/color/convert";
import { themesToTokens } from "@/lib/color/export";
import { colorName } from "@/lib/color/names";
import { checkTheme, makeThemes, ROLE_USE, ROLES, type Theme, type ThemeId, themesToCss } from "@/lib/color/roles";
import { usePalette } from "@/lib/palette/store";
import { useLocale } from "@/use-locale";
import { copyColour } from "@/lib/bench/actions";
import { Drawer } from "../drawer";
import { FileView } from "../file-view";
import { NotationChoice } from "../notation-choice";

const THEMES: [ThemeId, string][] = [
  ["light", "Light"],
  ["dark", "Dark"],
];

/** The palette as the colours of an interface, for a light and a dark theme, with every readable pair checked. */
export function RolesDrawer() {
  const language = useLocale();
  const { swatches, colors, title } = usePalette();
  const chosen = leads.use();
  const settings = sheetSettings.use();
  const [file, setFile] = useState<"css" | "tokens">("css");
  const lead = {
    accent: chosen.accent && resolve(chosen.accent, swatches, ""),
    highlight: chosen.highlight && resolve(chosen.highlight, swatches, ""),
  };
  const themes = makeThemes(colors, { accent: lead.accent || undefined, highlight: lead.highlight || undefined });
  const checks = { light: checkTheme(themes.light), dark: checkTheme(themes.dark) };
  const all = [...checks.light, ...checks.dark];
  const good = all.filter(({ pass }) => pass).length;
  const text = file === "css" ? themesToCss(themes, (hex) => formatColor(hex, settings.notation)) : themesToTokens(themes);
  const type = file === "css" ? "text/css" : "application/json";

  return (
    <Drawer title="Interface colours" about="Twelve roles for a light and a dark theme, taken from this palette. Every pair that has to be read is checked, and moved until it passes." className="roles-drawer">
      <div className="roles">
        <div className="roles-side">
          <Lead label={t("Accent, for main buttons and links")} chosen={chosen.accent} onPick={(accent) => leads.set({ ...chosen, accent })} />
          <Lead label={t("Highlight, for badges and marks")} chosen={chosen.highlight} onPick={(highlight) => leads.set({ ...chosen, highlight })} />
          <p className="roles-sum">
            {good === all.length ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <X size={20} strokeWidth={3} aria-hidden="true" />}
            <span>{t("{pass} of {all} checks pass", { pass: good, all: all.length })}</span>
          </p>
        </div>
        <div className="roles-show">
          {THEMES.map(([id, name]) => (
            <Specimen key={id} theme={themes[id]} name={t(name)} />
          ))}
        </div>
        <div className="roles-table">
          <table>
            <thead>
              <tr>
                <th scope="col">Role</th>
                {THEMES.map(([id, name]) => (
                  <th key={id} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLES.map((role) => (
                <tr key={role}>
                  <th scope="row">
                    <code>{role}</code>
                    <span className="quiet">{t(ROLE_USE[role])}</span>
                  </th>
                  {THEMES.map(([id]) => {
                    const hex = themes[id][role];
                    const own = checks[id].filter(({ front }) => front === role);
                    const weakest = own.reduce<(typeof own)[number] | null>((a, b) => (a === null || b.ratio / b.target < a.ratio / a.target ? b : a), null);
                    return (
                      <td key={id}>
                        <button type="button" aria-label={t("Copy {hex}", { hex: hex.toUpperCase() })} onClick={() => copyColour(hex.toUpperCase())}>
                          <span className="roles-chip" style={{ background: hex }} aria-hidden="true" />
                          <span className="hex">{hex.toUpperCase()}</span>
                        </button>
                        {weakest ? (
                          <span className="num quiet" title={t("Lowest contrast, needs {target} to 1", { target: weakest.target.toLocaleString(language) })}>
                            {weakest.pass ? null : <X size={14} strokeWidth={3} aria-hidden="true" />}
                            {formatRatio(weakest.ratio, language)}
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="roles-file">
          <div className="file-choices">
            <fieldset className="notation">
              <legend>Format</legend>
              <div className="choices">
                {(["css", "tokens"] as const).map((id) => (
                  <label key={id}>
                    <input type="radio" className="unseen" name="roles-file" checked={file === id} onChange={() => setFile(id)} />
                    {id === "css" ? t("CSS variables") : t("Design tokens")}
                  </label>
                ))}
              </div>
            </fieldset>
            {file === "css" ? <NotationChoice value={settings.notation} onPick={(notation) => sheetSettings.set({ ...settings, notation })} /> : null}
          </div>
          <FileView text={text} label={file === "css" ? t("CSS variables") : t("Design tokens")} title={`${title || "palette"} theme`} ending={file === "css" ? "css" : "tokens.json"} make={() => new Blob([text], { type: `${type};charset=utf-8` })} />
        </div>
      </div>
    </Drawer>
  );
}

function Lead({ label, chosen, onPick }: { label: string; chosen: string | undefined; onPick: (id: string | undefined) => void }) {
  const { swatches } = usePalette();
  const group = useId();
  const known = swatches.some(({ id }) => id === chosen);
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div className="pick-row">
        <label className="pick-auto">
          <input type="radio" className="unseen" name={group} checked={!known} onChange={() => onPick(undefined)} />
          Automatic
        </label>
        {swatches.map(({ id, hex }, index) => (
          <label key={id} style={{ background: hex, color: `var(--i${index})` }} title={colorName(hex)}>
            <input type="radio" className="unseen" name={group} checked={chosen === id} aria-label={`${hex.toUpperCase()}, ${colorName(hex)}`} onChange={() => onPick(id)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A small piece of an interface that uses every role once. */
function Specimen({ theme, name }: { theme: Theme; name: string }) {
  const values = Object.fromEntries(ROLES.map((role) => [`--r-${role}`, theme[role]])) as CSSProperties;
  return (
    <div className="specimen" style={values} role="img" aria-label={t("{theme} theme on a small booking form", { theme: name })}>
      <div aria-hidden="true" translate="no">
        <p className="specimen-title">Book a lane</p>
        <p className="specimen-muted">Moonrise Lido, tonight</p>
        <div className="specimen-card">
          <p>
            Lane 3 <span className="specimen-mark">Quiet lane</span>
          </p>
          <p className="specimen-muted">45 minutes from 22:15</p>
          <p className="specimen-field">Imogen Drift</p>
          <p className="specimen-row">
            <span className="specimen-button">Book it</span>
            <span className="specimen-link">See all lanes</span>
          </p>
        </div>
      </div>
    </div>
  );
}
