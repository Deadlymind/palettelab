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
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);
  return seen;
}
