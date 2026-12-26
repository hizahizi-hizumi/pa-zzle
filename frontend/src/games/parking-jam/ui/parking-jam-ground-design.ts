import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/parking-jam/assets/ground-motif.svg";

export const parkingJamGroundDesign = {
  motifUrl,
  lineColor: "#33424f",
} as const satisfies PlayGroundDesign;
