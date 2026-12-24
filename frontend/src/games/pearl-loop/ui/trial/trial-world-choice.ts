import { useSyncExternalStore } from "react";

export const trialWorldIds = ["now", "a", "b", "c", "d", "e"] as const;

export type TrialWorldId = (typeof trialWorldIds)[number];

const STORAGE_KEY = "pearl-loop-trial-world";
const QUERY_NAME = "world";

const listeners = new Set<() => void>();

function readTrialWorldId(value: string | null): TrialWorldId | null {
  return trialWorldIds.find((id) => id === value) ?? null;
}

function getTrialWorldId(): TrialWorldId {
  const query = new URLSearchParams(window.location.search).get(QUERY_NAME);
  return (
    readTrialWorldId(query) ??
    readTrialWorldId(window.sessionStorage.getItem(STORAGE_KEY)) ??
    "now"
  );
}

export function chooseTrialWorld(id: TrialWorldId): void {
  window.sessionStorage.setItem(STORAGE_KEY, id);
  const url = new URL(window.location.href);
  if (url.searchParams.has(QUERY_NAME)) {
    url.searchParams.set(QUERY_NAME, id);
    window.history.replaceState(window.history.state, "", url);
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  // URL で選んだ世界を、`world` の付かない次の画面へ引き継ぐ。
  window.sessionStorage.setItem(STORAGE_KEY, getTrialWorldId());
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTrialWorldId(): TrialWorldId {
  return useSyncExternalStore(subscribe, getTrialWorldId);
}
