"use client";

import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadBlob, downloadText, paletteToExport, toPng, toSvg } from "@/lib/color/export";
import { slugify } from "@/lib/color/names";
import { CodeExport } from "./code-export";
import { copyText } from "./helpers";

const fieldClass =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

export function ExportDialog({
  open,
  onOpenChange,
  colors,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  colors: string[];
}) {
  useLocale();
  // Follow the active locale until the first edit, including an intentional empty title.
  const [customTitle, setTitle] = useState<string | null>(null);
  const title = customTitle ?? t("My palette");
  const displayTitle = title.trim() || t("Palette");
  const codeTitle = customTitle === null ? "My palette" : customTitle.trim() || "Palette";
  const [prefix, setPrefix] = useState("palette");
  const slug = slugify(prefix, "palette");
  const fileBase = slugify(codeTitle, "palette");
  const exportColors = paletteToExport(colors, slug);
  const svg = open ? toSvg(exportColors, displayTitle) : "";
  const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  const png = () => toPng(exportColors, displayTitle);

  const downloadPng = async () => {
    try {
      downloadBlob(await png(), `${fileBase}.png`);
    } catch {
      toast.error("Could not create the PNG in this browser.");
    }
  };

  const copyPng = async () => {
    try {
      // Safari only allows clipboard writes when the ClipboardItem is created synchronously with a promise.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
      toast.success("PNG copied");
    } catch {
      toast.error("This browser cannot copy images. Download the PNG instead.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pe-7">
          <DialogTitle className="font-display text-xl">Export palette</DialogTitle>
          <DialogDescription>Copy code for your project or download a swatch sheet. Everything is generated on your device.</DialogDescription>
        </DialogHeader>

        <div className="flex h-9 overflow-hidden rounded-lg border border-foreground/10" aria-hidden="true">
          {colors.map((c, i) => (
            <span key={`${c}-${i}`} className="flex-1" style={{ background: c }} />
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Palette name
            <input dir="auto" translate="no" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className={fieldClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Variable prefix
            <input dir="ltr" translate="no" value={prefix} maxLength={32} spellCheck={false} onChange={(e) => setPrefix(e.target.value)} className={`${fieldClass} font-mono`} />
          </label>
        </div>

        <Tabs dir={rtl() ? "rtl" : "ltr"} defaultValue="code" className="min-w-0 gap-4">
          <TabsList>
            <TabsTrigger value="code">Code</TabsTrigger>
            <TabsTrigger value="image">Image</TabsTrigger>
          </TabsList>
          <TabsContent value="code" className="min-w-0">
            <CodeExport colors={exportColors} title={displayTitle} mapName={codeTitle} filename={fileBase} />
          </TabsContent>
          <TabsContent value="image" className="flex min-w-0 flex-col gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- an inline data URL generated on the device */}
            <img src={svgUrl} alt={`Swatch sheet preview with ${colors.length} colours`} className="w-full rounded-xl border" />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2 rounded-xl border p-3">
                <div className="text-sm font-medium">SVG swatch sheet</div>
                <p className="text-xs text-muted-foreground">Vector, 1200 × 630. Opens in any design tool.</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => copyText(svg, "SVG copied")}>
                    <Copy /> Copy
                  </Button>
                  <Button size="sm" className="flex-1" onClick={() => downloadText(svg, `${fileBase}.svg`, "image/svg+xml")}>
                    <Download /> Download
                  </Button>
                </div>
              </div>
              <div className="flex flex-col gap-2 rounded-xl border p-3">
                <div className="text-sm font-medium">PNG image</div>
                <p className="text-xs text-muted-foreground">2400 × 1260 pixels, ready to share.</p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={copyPng}>
                    <Copy /> Copy
                  </Button>
                  <Button size="sm" className="flex-1" onClick={downloadPng}>
                    <Download /> Download
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
