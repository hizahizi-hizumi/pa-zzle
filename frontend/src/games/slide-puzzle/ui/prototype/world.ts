import {
  type CSSProperties,
  createContext,
  useContext,
  useSyncExternalStore,
} from "react";

export const worlds = [
  { id: "current", label: "今の画面" },
  { id: "toy", label: "玩具" },
  { id: "line", label: "一筆タイル" },
  { id: "sky", label: "夜明けの空" },
  { id: "hai", label: "白い牌" },
  { id: "urushi", label: "漆の箱" },
] as const;

export type World = (typeof worlds)[number]["id"];

const storageKey = "slide-puzzle-prototype-world-2";
const listeners = new Set<() => void>();

function isWorld(value: string | null): value is World {
  return worlds.some(({ id }) => id === value);
}

function readInitialWorld(): World {
  const requested = new URLSearchParams(window.location.search).get("world");
  if (isWorld(requested)) {
    return requested;
  }
  const stored = window.sessionStorage.getItem(storageKey);
  return isWorld(stored) ? stored : "toy";
}

let selectedWorld: World | undefined;

function getWorld(): World {
  selectedWorld ??= readInitialWorld();
  return selectedWorld;
}

export function selectWorld(world: World) {
  selectedWorld = world;
  window.sessionStorage.setItem(storageKey, world);
  for (const listener of listeners) {
    listener();
  }
}

export function useSelectedWorld(): World {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getWorld);
}

/** チュートリアルと遊び方には渡さず、今の見た目のままにする。 */
export const WorldContext = createContext<World>("current");

export function useWorld(): World {
  return useContext(WorldContext);
}

export const slideDurationMsByWorld: Record<World, number> = {
  current: 150,
  toy: 150,
  line: 180,
  sky: 230,
  hai: 130,
  urushi: 220,
};

export const slideTransitionByWorld: Record<World, CSSProperties> = {
  current: {},
  toy: { transition: "transform 150ms cubic-bezier(.3,0,.5,1)" },
  line: { transition: "transform 180ms cubic-bezier(.3,.1,.3,1)" },
  sky: { transition: "transform 230ms cubic-bezier(.2,.6,.2,1)" },
  hai: { transition: "transform 130ms cubic-bezier(.35,0,.7,1)" },
  urushi: { transition: "transform 220ms cubic-bezier(.3,.3,.2,1)" },
};
