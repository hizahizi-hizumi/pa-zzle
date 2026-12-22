import { useSyncExternalStore } from "react";

export const lightUpWorlds = [
  { id: "now", label: "今" },
  { id: "mural", label: "床の絵" },
  { id: "lighthouse", label: "灯台" },
  { id: "snow-town", label: "雪の町" },
  { id: "blueprint", label: "青図" },
  { id: "field", label: "畑" },
] as const;

export type LightUpWorldId = (typeof lightUpWorlds)[number]["id"];

const STORAGE_KEY = "light-up-world-trial";
const listeners = new Set<() => void>();

function parseWorld(value: string | null): LightUpWorldId | null {
  return lightUpWorlds.find(({ id }) => id === value)?.id ?? null;
}

function readInitialWorld(): LightUpWorldId {
  if (typeof window === "undefined") {
    return "now";
  }
  return (
    parseWorld(new URLSearchParams(window.location.search).get("world")) ??
    parseWorld(window.sessionStorage.getItem(STORAGE_KEY)) ??
    "now"
  );
}

let current = readInitialWorld();

export function selectLightUpWorld(world: LightUpWorldId): void {
  current = world;
  window.sessionStorage.setItem(STORAGE_KEY, world);
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLightUpWorld(): LightUpWorldId {
  return useSyncExternalStore(subscribe, () => current);
}

export function isWorldSwitcherHidden(): boolean {
  return new URLSearchParams(window.location.search).has("clean");
}
