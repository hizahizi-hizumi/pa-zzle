import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/light-up/assets/ground-motif.svg";

export const lightUpGroundDesign = {
  motifUrl,
  lineColor: "#143c7c",
} as const satisfies PlayGroundDesign;
