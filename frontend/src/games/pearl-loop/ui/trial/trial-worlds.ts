import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import type { TrialWorldId } from "@/games/pearl-loop/ui/trial/trial-world-choice";
import { atelier } from "@/games/pearl-loop/ui/trial/worlds/atelier";

/** `now` は、試作を使わない今の盤面。 */
export const trialWorlds = {
  now: null,
  a: atelier,
  b: null,
  c: null,
  d: null,
  e: null,
} as const satisfies Record<TrialWorldId, TrialWorld | null>;
