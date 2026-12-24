import { useEffect, useState } from "react";

import type { TrialWorld } from "@/games/number-snake/ui/world-trial/trial-world";

/** 1つの世界の壊れがほかへ及ばないよう、選んだ世界だけを読み込む。 */
const loaders: Record<
  string,
  { label: string; load: () => Promise<{ world: TrialWorld }> }
> = {
  "simple-thick": {
    label: "太い蛇",
    load: () =>
      import("@/games/number-snake/ui/world-trial/worlds/simple-thick"),
  },
  "simple-thin": {
    label: "細い蛇",
    load: () =>
      import("@/games/number-snake/ui/world-trial/worlds/simple-thin"),
  },
  "simple-paper": {
    label: "白い盤の蛇",
    load: () =>
      import("@/games/number-snake/ui/world-trial/worlds/simple-paper"),
  },
};

export const trialWorldChoices = [
  { id: "now", label: "今" },
  ...Object.entries(loaders).map(([id, { label }]) => ({ id, label })),
];

const STORAGE_KEY = "number-snake-world-trial";

function readWorldId(): string {
  const requested = new URLSearchParams(window.location.search).get("world");
  if (requested !== null) {
    window.sessionStorage.setItem(STORAGE_KEY, requested);
    return requested;
  }
  return window.sessionStorage.getItem(STORAGE_KEY) ?? "now";
}

export function useTrialWorld() {
  const [worldId, setWorldId] = useState(readWorldId);
  const [world, setWorld] = useState<TrialWorld | null>(null);
  useEffect(() => {
    let current = true;
    const loader = loaders[worldId];
    if (!loader) {
      setWorld(null);
      return;
    }
    loader.load().then((module) => {
      if (current) {
        setWorld(module.world);
      }
    });
    return () => {
      current = false;
    };
  }, [worldId]);
  return {
    worldId,
    world,
    selectWorld(id: string) {
      window.sessionStorage.setItem(STORAGE_KEY, id);
      setWorldId(id);
    },
  };
}
