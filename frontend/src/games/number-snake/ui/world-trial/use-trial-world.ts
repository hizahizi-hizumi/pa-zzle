import { useEffect, useState } from "react";

import type { TrialWorld } from "@/games/number-snake/ui/world-trial/trial-world";

/** 1つの世界の壊れがほかへ及ばないよう、選んだ世界だけを読み込む。 */
const loaders: Record<
  string,
  { label: string; load: () => Promise<{ world: TrialWorld }> }
> = {
  "wood-snake": {
    label: "木の蛇",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/wood-snake"),
  },
  "grass-snake": {
    label: "草むら蛇",
    load: () =>
      import("@/games/number-snake/ui/world-trial/worlds/grass-snake"),
  },
  "mosaic-snake": {
    label: "モザイク蛇",
    load: () =>
      import("@/games/number-snake/ui/world-trial/worlds/mosaic-snake"),
  },
  necklace: {
    label: "首飾り",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/necklace"),
  },
  map: {
    label: "旅の地図",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/map"),
  },
  lantern: {
    label: "提灯",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/lantern"),
  },
  terrace: {
    label: "棚田",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/terrace"),
  },
  domino: {
    label: "ドミノ",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/domino"),
  },
  garden: {
    label: "石庭",
    load: () => import("@/games/number-snake/ui/world-trial/worlds/garden"),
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
