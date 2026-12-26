import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/packing-puzzle/assets/ground-motif.svg";

export const packingPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#a5d0c9",
  lineColor: "#1c5b5c",
  ownColor: "oklch(0.36 0.06 50)",
} as const satisfies PlayGroundDesign;
