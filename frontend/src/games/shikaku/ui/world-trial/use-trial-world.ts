import { useState } from "react";

import type { TrialWorld } from "@/games/shikaku/ui/world-trial/trial-world";
import { chocoWorld } from "@/games/shikaku/ui/world-trial/worlds/choco";
import { fieldWorld } from "@/games/shikaku/ui/world-trial/worlds/field";
import { houseWorld } from "@/games/shikaku/ui/world-trial/worlds/house";
import { jubakoWorld } from "@/games/shikaku/ui/world-trial/worlds/jubako";
import { quiltWorld } from "@/games/shikaku/ui/world-trial/worlds/quilt";
import { stampWorld } from "@/games/shikaku/ui/world-trial/worlds/stamp";

export const trialWorlds: Record<string, TrialWorld> = {
  choco: chocoWorld,
  field: fieldWorld,
  house: houseWorld,
  stamp: stampWorld,
  quilt: quiltWorld,
  jubako: jubakoWorld,
};

const STORAGE_KEY = "shikaku-world-trial";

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
  return {
    worldId,
    world: trialWorlds[worldId],
    selectWorld(id: string) {
      window.sessionStorage.setItem(STORAGE_KEY, id);
      setWorldId(id);
    },
  };
}
