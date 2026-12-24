"use client";
import { type RefObject, useEffect, useState, useSyncExternalStore } from "react";

const never = () => () => undefined;
/** False while the page still shows what was sent, true from the first render of its own. */
export const useMounted = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** Whether any part of the element is on screen. */
export function useOnScreen(target: RefObject<Element | null>, atFirst: boolean): boolean {
  const [seen, setSeen] = useState(atFirst);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver((entries) => setSeen(entries[entries.length - 1].isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);
  return seen;
}

/** Writes the height of an element into a variable of its parent, for what stands behind it. */
export function useHeightOf(target: RefObject<HTMLElement | null>, name: string): void {
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new ResizeObserver(() => element.parentElement?.style.setProperty(name, `${element.offsetHeight}px`));
    observer.observe(element);
    return () => observer.disconnect();
  }, [target, name]);
}

/** After a click with the mouse, Space makes the next palette and does not press the same button once more. */
export function useFreeSpace(): void {
  useEffect(() => {
    // The click on a label only reaches its box after this one, so it waits for a moment.
    const letGo = () =>
      setTimeout(() => {
        const now = document.activeElement;
        if (now instanceof HTMLElement && now.matches("main :is(button, input[type=radio], input[type=checkbox])") && !now.matches(":focus-visible")) now.blur();
      });
    document.addEventListener("click", letGo);
    return () => document.removeEventListener("click", letGo);
  }, []);
}
