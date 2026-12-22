import type { ReactNode } from "react";

/** The top of a page that is there for reading: the palette once more, with the title across it. */
export function Band({ children }: { children: ReactNode }) {
  return (
    <div className="band field">
      <h1 className="across">
        <span>{children}</span>
      </h1>
    </div>
  );
}
