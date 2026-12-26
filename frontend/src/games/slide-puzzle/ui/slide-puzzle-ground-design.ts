import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/slide-puzzle/assets/ground-motif.svg";

export const slidePuzzleGroundDesign = {
  motifUrl,
  groundColor: "#dacbb3",
  lineColor: "#54473a",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
