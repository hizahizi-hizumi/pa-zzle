import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/slide-puzzle/assets/ground-motif.svg";

export const slidePuzzleGroundDesign = {
  motifUrl,
  lineColor: "#54473a",
} as const satisfies PlayGroundDesign;
