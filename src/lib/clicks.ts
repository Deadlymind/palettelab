import type { MouseEvent } from "react";

/** For buttons where the second click of a double click would take the first one back, or hit what has moved into its place. */
export const single =
  (action: (event: MouseEvent) => void) =>
  (event: MouseEvent): void => {
    if (event.detail < 2) action(event);
  };

/** Whether a button was pressed on the keyboard. When it goes away with what it removes, the focus has to go on to a neighbour. */
export const byKeyboard = (event: MouseEvent): boolean => event.detail === 0;
/** Moves the focus once the page has been drawn again. */
export const focusSoon = (find: () => HTMLElement | null | undefined): void => void requestAnimationFrame(() => find()?.focus());
