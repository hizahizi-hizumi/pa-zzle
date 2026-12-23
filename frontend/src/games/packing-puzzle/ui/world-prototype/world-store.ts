import { lazy, useSyncExternalStore } from "react";

import type { PrototypeWorld } from "@/games/packing-puzzle/ui/world-prototype/world";

export const prototypeWorlds = [
  { id: "now", name: "今の画面" },
  { id: "cookie-tin", name: "A 焼き菓子の缶" },
  { id: "suitcase", name: "B 旅行かばん" },
  { id: "bento", name: "C 弁当箱" },
  { id: "cat-box", name: "D 猫の箱" },
  { id: "cargo-ship", name: "E 貨物船" },
  { id: "typesetting", name: "F 活版" },
] as const;

export type PrototypeWorldId = (typeof prototypeWorlds)[number]["id"];

const STORAGE_KEY = "packing-puzzle-world-prototype";
const listeners = new Set<() => void>();

function isWorldId(value: string | null): value is PrototypeWorldId {
  return prototypeWorlds.some(({ id }) => id === value);
}

function readInitialWorld(): PrototypeWorldId {
  const requested = new URLSearchParams(window.location.search).get("world");
  const stored = window.sessionStorage.getItem(STORAGE_KEY);
  return isWorldId(requested) ? requested : isWorldId(stored) ? stored : "now";
}

let current = readInitialWorld();

export function selectPrototypeWorld(id: PrototypeWorldId): void {
  current = id;
  window.sessionStorage.setItem(STORAGE_KEY, id);
  for (const listener of listeners) {
    listener();
  }
}

export function usePrototypeWorldId(): PrototypeWorldId {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

const modules = import.meta.glob<{ world: PrototypeWorld }>("./worlds/*.tsx");

function lazyPart<Part extends keyof PrototypeWorld>(id: string, part: Part) {
  return lazy(async () => ({
    default: (await modules[`./worlds/${id}.tsx`]!()).world[
      part
    ] as PrototypeWorld[Part],
  }));
}

export type LazyWorld = PrototypeWorld;

export const lazyWorlds = Object.fromEntries(
  prototypeWorlds
    .filter(({ id }) => id !== "now")
    .map(({ id }) => [
      id,
      {
        Ground: lazyPart(id, "Ground"),
        Frame: lazyPart(id, "Frame"),
        Tray: lazyPart(id, "Tray"),
        Piece: lazyPart(id, "Piece"),
        Cover: lazyPart(id, "Cover"),
      },
    ]),
) as unknown as Record<Exclude<PrototypeWorldId, "now">, LazyWorld>;

/** 入る所の影の色は、世界の部品を読み込む前にも要るので、ここに置く。 */
export const landingColors: Record<PrototypeWorldId, string> = {
  now: "var(--packing-landing)",
  "cookie-tin": "rgb(80 45 20 / 0.3)",
  suitcase: "rgb(30 25 45 / 0.3)",
  bento: "rgb(20 20 20 / 0.32)",
  "cat-box": "rgb(80 50 25 / 0.3)",
  "cargo-ship": "rgb(10 20 30 / 0.4)",
  typesetting: "rgb(20 20 25 / 0.35)",
};

export function usePrototypeWorld(): LazyWorld | null {
  const id = usePrototypeWorldId();
  return id === "now" ? null : lazyWorlds[id];
}
