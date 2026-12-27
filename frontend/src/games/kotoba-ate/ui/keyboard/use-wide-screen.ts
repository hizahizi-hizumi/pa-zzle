import { useSyncExternalStore } from "react";

/** Tailwind の `lg:landscape` と同じ条件。盤面とキーを横に並べ、五十音を全部出せる画面。 */
const WIDE_SCREEN_QUERY = "(min-width: 64rem) and (orientation: landscape)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia?.(WIDE_SCREEN_QUERY);
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

function isWideScreen(): boolean {
  return window.matchMedia?.(WIDE_SCREEN_QUERY).matches ?? false;
}

export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, isWideScreen);
}
