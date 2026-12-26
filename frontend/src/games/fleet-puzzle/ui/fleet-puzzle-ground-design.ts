import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fleet-puzzle/assets/ground-motif.svg";

export const fleetPuzzleGroundDesign = {
  motifUrl,
  lineColor: "#1f5668",
} as const satisfies PlayGroundDesign;
