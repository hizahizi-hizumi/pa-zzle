import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/loop-puzzle/assets/ground-motif.svg";

export const loopPuzzleGroundDesign = {
  motifUrl,
  lineColor: "#38662a",
} as const satisfies PlayGroundDesign;
