import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/number-snake/assets/ground-motif.svg";

export const numberSnakeGroundDesign = {
  motifUrl,
  lineColor: "#2b6448",
} as const satisfies PlayGroundDesign;
