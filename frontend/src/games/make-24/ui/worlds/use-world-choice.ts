import { useEffect, useSyncExternalStore } from "react";

import {
  isMake24WorldChoice,
  type Make24WorldChoice,
} from "@/games/make-24/ui/worlds/world-ids";

const QUERY_NAME = "world";
const STORAGE_KEY = "make-24-world";

const listeners = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

/** URL の指定が無ければ、このタブで最後に選んだ世界を続ける。 */
function readChoice(): Make24WorldChoice | null {
  const queried = new URLSearchParams(window.location.search).get(QUERY_NAME);
  if (isMake24WorldChoice(queried)) {
    return queried;
  }
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  return isMake24WorldChoice(stored) ? stored : null;
}

function choose(choice: Make24WorldChoice): void {
  const url = new URL(window.location.href);
  url.searchParams.set(QUERY_NAME, choice);
  // 途中のプレイを作り直さないよう、ルーターを通さずに URL だけを書き換える。
  window.history.replaceState(window.history.state, "", url);
  window.sessionStorage.setItem(STORAGE_KEY, choice);
  for (const notify of listeners) {
    notify();
  }
}

export function useWorldChoice() {
  const choice = useSyncExternalStore(subscribe, readChoice);
  useEffect(() => {
    if (choice !== null) {
      window.sessionStorage.setItem(STORAGE_KEY, choice);
    }
  }, [choice]);
  return { choice, choose };
}
