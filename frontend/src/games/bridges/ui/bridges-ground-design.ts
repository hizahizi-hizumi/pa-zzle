import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/bridges/assets/ground-motif.svg";

export const bridgesGroundDesign = {
  motifUrl,
  lineColor: "#1b4f60",
} as const satisfies PlayGroundDesign;
