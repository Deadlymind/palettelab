"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Notation } from "@/lib/color/convert";
import { CODE_FORMATS, downloadText, toCode, type CodeFormat, type ExportColor } from "@/lib/color/export";
import { cn } from "@/lib/utils";
import { copyText } from "./helpers";

const NOTATIONS: { id: Notation; label: string }[] = [
  { id: "hex", label: "HEX" },
  { id: "rgb", label: "RGB" },
  { id: "hsl", label: "HSL" },
  { id: "oklch", label: "OKLCH" },
];

/** Format tabs, a notation select, the generated code and copy / download buttons. */
export function CodeExport({
  colors,
  title,
  mapName = title,
  filename,
  className,
}: {
  colors: ExportColor[];
  title: string;
  mapName?: string;
  filename: string;
  className?: string;
}) {
  useLocale();
  const [format, setFormat] = useState<CodeFormat>("css");
  const [notation, setNotation] = useState<Notation>("hex");
  const meta = CODE_FORMATS.find((f) => f.id === format) ?? CODE_FORMATS[0];
  const code = toCode(format, colors, notation, format === "scss" ? mapName : title);

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Export format" className="flex max-w-full flex-wrap rounded-lg bg-muted p-1">
          {CODE_FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={format === f.id}
              onClick={() => setFormat(f.id)}
              className={cn(
                "h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
                format === f.id && "bg-background text-foreground shadow-sm",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        {format !== "json" && (
          <Select value={notation} onValueChange={(v) => setNotation(v as Notation)}>
            <SelectTrigger size="sm" className="w-28" aria-label="Colour notation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NOTATIONS.map((n) => (
                <SelectItem key={n.id} value={n.id}>
                  {n.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <div className="ms-auto flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadText(code, `${filename}.${meta.ext}`, meta.mime)}>
            <Download /> Download
          </Button>
          <Button size="sm" onClick={() => copyText(code, `${meta.label} copied`)}>
            <Copy /> Copy
          </Button>
        </div>
      </div>
      <pre
        tabIndex={0}
        dir="ltr"
        aria-label={t(`${meta.label} code`)}
        className="max-h-80 overflow-auto rounded-xl border bg-muted/50 p-4 font-mono text-[12.5px] leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
