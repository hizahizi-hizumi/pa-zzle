import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import type { TrialWorldId } from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { atelier } from "@/games/pearl-loop/ui/trial/worlds/atelier";
import { beach } from "@/games/pearl-loop/ui/trial/worlds/beach";
import { seabed } from "@/games/pearl-loop/ui/trial/worlds/seabed";

/** `now` は、試作を使わない今の盤面。 */
export const trialWorlds = {
  now: null,
  a: atelier,
  b: seabed,
  c: beach,
  d: null,
  e: null,
} as const satisfies Record<TrialWorldId, TrialWorld | null>;
