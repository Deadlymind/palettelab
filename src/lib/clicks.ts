import type { MouseEvent } from "react";

/** For buttons where the second click of a double click would take the first one back, or hit what has moved into its place. */
export const single =
  (action: () => void) =>
  (event: MouseEvent): void => {
    if (event.detail < 2) action();
  };
