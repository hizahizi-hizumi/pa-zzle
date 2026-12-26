import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hakoiri-musume/assets/ground-motif.svg";

export const hakoiriMusumeGroundDesign = {
  motifUrl,
  lineColor: "#66390f",
} as const satisfies PlayGroundDesign;
