import { useSyncExternalStore } from "react";

export type Concept = "recall" | "now";

const listeners = new Set<() => void>();
let current: Concept =
  new URLSearchParams(window.location.search).get("view") === "now"
    ? "now"
    : "recall";

export function toggleConcept(): void {
  current = current === "now" ? "recall" : "now";
  for (const listener of listeners) {
    listener();
  }
}

export function useConcept(): Concept {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
