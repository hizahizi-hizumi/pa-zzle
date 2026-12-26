import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/pearl-loop/assets/ground-motif.svg";

export const pearlLoopGroundDesign = {
  motifUrl,
  lineColor: "#34428f",
} as const satisfies PlayGroundDesign;
