"use client";
import { Copy, Download } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, SendMenu, toast } from "@/kit";
import { single } from "@/lib/clicks";
import { formatOf, type FormatId } from "@/lib/color/export";

type Props = {
  format: FormatId;
  /** The text of the file, or a picture of what is in it when it has none. */
  text?: string;
  children?: ReactNode;
  /** Name without its ending. */
  title: string;
  make: () => Blob | Promise<Blob>;
  /** What can be chosen about this file, beside its buttons. */
  choices?: ReactNode;
};

/** A file as it will be saved, below the buttons that copy and save exactly this. */
export function FileView({ format, text, children, title, make, choices }: Props) {
  const { label, ending, type } = formatOf(format);
  const name = fileName(title, ending);
  const download = async () => {
    try {
      save(await make(), name);
    } catch {
      toast.error(t("This file could not be made in this browser. Try another format."));
    }
  };
  return (
    <div className="file">
      <div className="file-bar">
        {choices}
        <div className="file-buttons">
          <button type="button" className="btn" onClick={single(() => void download())}>
            <Download size={18} aria-hidden="true" />
            Download
          </button>
          {text === undefined ? null : (
            <button type="button" className="btn line" onClick={() => void copy(text, t("{format} copied", { format: t(label) }))}>
              <Copy size={18} aria-hidden="true" />
              Copy
            </button>
          )}
          <SendMenu like={{ name, type }} make={async () => [new File([await make()], name, { type })]} className="btn line" iconSize={18} />
        </div>
      </div>
      {text === undefined ? (
        children
      ) : (
        <pre tabIndex={0} aria-label={t("Preview of the file")}>
          <code>{text}</code>
        </pre>
      )}
    </div>
  );
}
