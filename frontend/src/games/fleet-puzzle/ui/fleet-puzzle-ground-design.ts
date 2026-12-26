import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fleet-puzzle/assets/ground-motif.svg";

export const fleetPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#a9c4d0",
  lineColor: "#1f5668",
  ownColor: "oklch(0.52 0.11 75)",
} as const satisfies PlayGroundDesign;
