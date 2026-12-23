import { useSyncExternalStore } from "react";

export const worlds = [
  { id: "now", name: "今" },
  { id: "station", name: "A 駅" },
  { id: "press", name: "B 活版" },
  { id: "lock", name: "C 錠" },
  { id: "lantern", name: "D 提灯" },
  { id: "window", name: "E 窓" },
  { id: "chalk", name: "F 黒板" },
] as const;

export type WorldId = (typeof worlds)[number]["id"];

const STORAGE_KEY = "kotoba-ate-world";
const listeners = new Set<() => void>();

function readInitialWorld(): WorldId {
  const asked =
    new URLSearchParams(window.location.search).get("world") ??
    window.sessionStorage.getItem(STORAGE_KEY);
  return worlds.find(({ id }) => id === asked)?.id ?? "now";
}

let current: WorldId = readInitialWorld();
document.documentElement.dataset.ka = current;

export function selectWorld(id: WorldId) {
  current = id;
  document.documentElement.dataset.ka = id;
  window.sessionStorage.setItem(STORAGE_KEY, id);
  for (const listener of listeners) {
    listener();
  }
}

export function useWorld(): WorldId {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
