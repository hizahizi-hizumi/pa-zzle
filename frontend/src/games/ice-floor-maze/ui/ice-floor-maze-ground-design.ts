import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/ice-floor-maze/assets/ground-motif.svg";

export const iceFloorMazeGroundDesign = {
  motifUrl,
  groundColor: "#c6dfec",
  lineColor: "#36699a",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
