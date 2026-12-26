import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fukumenzan/assets/ground-motif.svg";

export const fukumenzanGroundDesign = {
  motifUrl,
  lineColor: "#6b5210",
} as const satisfies PlayGroundDesign;
