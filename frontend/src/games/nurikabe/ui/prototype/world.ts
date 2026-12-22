import { useSyncExternalStore } from "react";

export const worlds = [
  { id: "now", label: "今" },
  { id: "ink", label: "水墨画" },
  { id: "sand", label: "枯山水" },
  { id: "sandgrid", label: "升目" },
  { id: "sandcheck", label: "市松" },
  { id: "isles", label: "群島" },
  { id: "plaster", label: "左官" },
  { id: "block", label: "版木" },
] as const;

/** 画面の下のボタンで切り替える世界。ほかの案は URL の world で開く。 */
export const comparedWorlds: readonly World[] = [
  "now",
  "sand",
  "sandgrid",
  "sandcheck",
  "plaster",
];

export type World = (typeof worlds)[number]["id"];

/** 海が暗く、合図の枠を白く描く世界。 */
export const darkSeaWorlds: ReadonlySet<World> = new Set([
  "now",
  "ink",
  "isles",
]);

const KEY = "nurikabe-prototype-world";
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
