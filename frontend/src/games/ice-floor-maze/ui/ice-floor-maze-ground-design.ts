import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/ice-floor-maze/assets/ground-motif.svg";

export const iceFloorMazeGroundDesign = {
  motifUrl,
  lineColor: "#36699a",
} as const satisfies PlayGroundDesign;
