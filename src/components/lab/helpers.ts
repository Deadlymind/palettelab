"use client";

import { LocalizedText } from "@/components/site/localized-text";
import { createElement, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

/**
 * False on the server, during hydration and for the first moment after a
 * client-side navigation; true right after the component has mounted.
 *
 * The generator reads the palette and the open tab from `window.location`.
 * During a client-side navigation Next.js only updates the address when the
 * new page commits, so reading it in the very first render would still see the
 * previous page's URL. Waiting for mount makes the address reliable.
 */
export function useClientReady(): boolean {
  const [store] = useState(() => {
    const state = { ready: false };
    return {
      subscribe(listener: () => void) {
        let cancelled = false;
        queueMicrotask(() => {
          if (cancelled) return;
          state.ready = true;
          listener();
        });
        return () => {
          cancelled = true;
        };
      },
      get: () => state.ready,
    };
  });
  return useSyncExternalStore(store.subscribe, store.get, () => false);
}

export async function copyText(text: string, message = "Copied to clipboard", values?: Record<string, string | number>) {
  const feedback = createElement(LocalizedText, { message, values });
  try {
    await navigator.clipboard.writeText(text);
    toast.success(feedback);
  } catch {
    // Clipboard API can be blocked (insecure context, permissions): fall back to a hidden textarea.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    if (ok) toast.success(feedback);
    else toast.error("Could not copy. Select the text and copy it manually.");
  }
}

/** True when a keyboard shortcut should be ignored because the user is typing or operating a control. */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return (
    target.closest(
      "input, textarea, select, button, a, summary, [contenteditable='true'], [role='slider'], [role='tab'], [role='dialog'], [role='menu'], [role='listbox'], [role='combobox'], [role='option']",
    ) !== null
  );
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest("input, textarea, select, [contenteditable='true']") !== null;
}
