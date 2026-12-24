import {
  type CSSProperties,
  createContext,
  useContext,
  useSyncExternalStore,
} from "react";

export const worlds = [
  { id: "current", label: "今の画面" },
  { id: "toy", label: "玩具" },
  { id: "lock", label: "からくり錠" },
  { id: "picture", label: "絵タイル" },
  { id: "glass", label: "ステンドグラス" },
  { id: "hai", label: "牌" },
] as const;

export type World = (typeof worlds)[number]["id"];

const storageKey = "slide-puzzle-prototype-world";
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
  lock: 260,
  picture: 210,
  glass: 280,
  hai: 130,
};

export const slideTransitionByWorld: Record<World, CSSProperties> = {
  current: {},
  toy: { transition: "transform 150ms cubic-bezier(.3,0,.5,1)" },
  lock: { transition: "transform 260ms cubic-bezier(.6,0,.25,1)" },
  picture: { transition: "transform 210ms cubic-bezier(.3,.1,.3,1)" },
  glass: { transition: "transform 280ms cubic-bezier(.2,.6,.2,1)" },
  hai: { transition: "transform 130ms cubic-bezier(.35,0,.7,1)" },
};
