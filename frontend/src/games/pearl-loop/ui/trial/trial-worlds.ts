import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import type { TrialWorldId } from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { atelier } from "@/games/pearl-loop/ui/trial/worlds/atelier";
import { beach } from "@/games/pearl-loop/ui/trial/worlds/beach";
import { lacquer } from "@/games/pearl-loop/ui/trial/worlds/lacquer";
import { nightSky } from "@/games/pearl-loop/ui/trial/worlds/night-sky";
import { seabed } from "@/games/pearl-loop/ui/trial/worlds/seabed";

/** `now` は、試作を使わない今の盤面。 */
export const trialWorlds = {
  now: null,
  a: atelier,
  b: seabed,
  c: beach,
  d: nightSky,
  e: lacquer,
} as const satisfies Record<TrialWorldId, TrialWorld | null>;
