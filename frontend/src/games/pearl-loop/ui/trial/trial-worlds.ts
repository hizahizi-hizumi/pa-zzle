import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import type { TrialWorldId } from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { atelier } from "@/games/pearl-loop/ui/trial/worlds/atelier";
import { beach } from "@/games/pearl-loop/ui/trial/worlds/beach";
import { nightSky } from "@/games/pearl-loop/ui/trial/worlds/night-sky";

/** `now` は、試作を使わない今の盤面。 */
export const trialWorlds = {
  now: null,
  a: atelier,
  c: beach,
  d: nightSky,
} as const satisfies Record<TrialWorldId, TrialWorld | null>;
