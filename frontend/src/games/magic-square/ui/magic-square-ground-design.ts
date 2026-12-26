import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/magic-square/assets/ground-motif.svg";

export const magicSquareGroundDesign = {
  motifUrl,
  groundColor: "#e2c9ba",
  lineColor: "#8a4326",
  ownColor: "oklch(0.46 0.13 255)",
} as const satisfies PlayGroundDesign;
