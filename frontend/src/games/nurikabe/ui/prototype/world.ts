import { useSyncExternalStore } from "react";

export const worlds = [
  { id: "now", label: "今" },
  { id: "plaster", label: "左官" },
  { id: "rooms", label: "間取り" },
  { id: "yard", label: "土塀と庭" },
  { id: "kura", label: "蔵" },
  { id: "paint", label: "ペンキ" },
] as const;

export type World = (typeof worlds)[number]["id"];

const KEY = "nurikabe-prototype-wall-world";
const listeners = new Set<() => void>();

function isWorld(value: string | null): value is World {
  return worlds.some(({ id }) => id === value);
}

function readWorld(): World {
  const fromUrl = new URLSearchParams(window.location.search).get("world");
  if (isWorld(fromUrl)) return fromUrl;
  const saved = window.localStorage.getItem(KEY);
  return isWorld(saved) ? saved : "now";
}

let current: World = typeof window === "undefined" ? "now" : readWorld();

export function setWorld(world: World) {
  current = world;
  window.localStorage.setItem(KEY, world);
  for (const listener of listeners) listener();
}

export function useWorld(): World {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
