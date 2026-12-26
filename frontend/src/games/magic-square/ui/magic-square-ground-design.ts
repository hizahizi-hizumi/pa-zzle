import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/magic-square/assets/ground-motif.svg";

export const magicSquareGroundDesign = {
  motifUrl,
  lineColor: "#8a4326",
} as const satisfies PlayGroundDesign;
