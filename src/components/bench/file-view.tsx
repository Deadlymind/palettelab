"use client";
import { Copy, Download } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { copy, fileName, save, toast } from "@/kit";

type Props = {
  /** The text of the file, or a picture of what is in it when it has none. */
  text?: string;
  children?: ReactNode;
  label: string;
  /** Name without its ending. */
  title: string;
  ending: string;
  make: () => Blob | Promise<Blob>;
  more?: ReactNode;
};

/** A file as it will be saved, with the buttons that copy and save exactly this. */
export function FileView({ text, children, label, title, ending, make, more }: Props) {
  const download = async () => {
    try {
      save(await make(), fileName(title, ending));
    } catch {
      toast.error(t("This file could not be made in this browser. Try another format."));
    }
  };
  return (
    <div className="file">
      {text === undefined ? (
        <div className="file-picture">{children}</div>
      ) : (
        <pre tabIndex={0} aria-label={t("Preview of the file")}>
          <code>{text}</code>
        </pre>
      )}
      <div className="file-buttons">
        {text === undefined ? null : (
          <button type="button" className="btn line" onClick={() => void copy(text, t("{format} copied", { format: label }))}>
            <Copy size={18} aria-hidden="true" />
            Copy
          </button>
        )}
        <button type="button" className="btn" onClick={() => void download()}>
          <Download size={18} aria-hidden="true" />
          Download
        </button>
        {more}
      </div>
    </div>
  );
}
