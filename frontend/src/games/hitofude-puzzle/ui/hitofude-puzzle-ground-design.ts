import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hitofude-puzzle/assets/ground-motif.svg";

export const hitofudePuzzleGroundDesign = {
  motifUrl,
  motifReachesHeading: true,
  groundColor: "#bcd8d3",
  lineColor: "#1f6f6b",
  ownColor: "oklch(0.48 0.085 187)",
} as const satisfies PlayGroundDesign;
