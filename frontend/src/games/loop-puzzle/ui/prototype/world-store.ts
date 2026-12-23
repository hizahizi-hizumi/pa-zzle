import { useSyncExternalStore } from "react";

export const prototypeWorlds = {
  current: "今の画面",
  thread: "1 糸掛け",
  cookie: "2 クッキー",
  rail: "3 線路",
  farm: "4 牧場",
  neon: "5 ネオン",
  saw: "6 糸のこ",
} as const;

export type PrototypeWorldId = keyof typeof prototypeWorlds;

export type SelectableWorldId = Exclude<PrototypeWorldId, "current">;

const STORAGE_KEY = "loop-puzzle-prototype-world";
const listeners = new Set<() => void>();

function isWorldId(value: string | null): value is PrototypeWorldId {
  return value !== null && value in prototypeWorlds;
}

function readInitialWorld(): PrototypeWorldId {
  if (typeof window === "undefined") {
    return "current";
  }
  const requested = new URLSearchParams(window.location.search).get("world");
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  if (isWorldId(requested)) {
    window.sessionStorage.setItem(STORAGE_KEY, requested);
    return requested;
  }
  return isWorldId(stored) ? stored : "current";
}

let currentWorld = readInitialWorld();

export function selectPrototypeWorld(world: PrototypeWorldId) {
  currentWorld = world;
  window.sessionStorage.setItem(STORAGE_KEY, world);
  for (const listener of listeners) {
    listener();
  }
}

export function usePrototypeWorld(): PrototypeWorldId {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => currentWorld,
  );
}
