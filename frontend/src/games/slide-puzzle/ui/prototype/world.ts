import {
  type CSSProperties,
  createContext,
  useContext,
  useSyncExternalStore,
} from "react";

export const worldGroups = [
  { label: null, worlds: [{ id: "current", label: "今" }] },
  {
    label: "一筆",
    worlds: [
      { id: "circle", label: "円" },
      { id: "ripple", label: "波紋" },
      { id: "bubbles", label: "泡" },
      { id: "wave", label: "うねり" },
    ],
  },
  {
    label: "夜明け",
    worlds: [
      { id: "bands", label: "帯" },
      { id: "sea", label: "海" },
      { id: "hills", label: "丘" },
      { id: "rings", label: "日輪" },
    ],
  },
] as const;

export type World = (typeof worldGroups)[number]["worlds"][number]["id"];
export type PictureWorld = Exclude<World, "current">;

export function isLineWorld(world: PictureWorld): boolean {
  return worldGroups[1].worlds.some(({ id }) => id === world);
}

const storageKey = "slide-puzzle-prototype-world-3";
const listeners = new Set<() => void>();

function isWorld(value: string | null): value is World {
  return worldGroups.some(({ worlds }) =>
    worlds.some(({ id }) => id === value),
  );
}

function readInitialWorld(): World {
  const requested = new URLSearchParams(window.location.search).get("world");
  if (isWorld(requested)) {
    return requested;
  }
  const stored = window.sessionStorage.getItem(storageKey);
  return isWorld(stored) ? stored : "circle";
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

export function getSlideDurationMs(world: World): number {
  return world === "current" ? 150 : 190;
}

export function getSlideTransition(world: World): CSSProperties {
  return world === "current"
    ? {}
    : {
        transition: `transform ${getSlideDurationMs(world)}ms cubic-bezier(.3,.1,.3,1)`,
      };
}
