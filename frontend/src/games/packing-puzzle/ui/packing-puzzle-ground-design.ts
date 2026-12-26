import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/packing-puzzle/assets/ground-motif.svg";

export const packingPuzzleGroundDesign = {
  motifUrl,
  lineColor: "#1c5b5c",
} as const satisfies PlayGroundDesign;
