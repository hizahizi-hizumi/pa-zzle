import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/water-sort/assets/ground-motif.svg";

export const waterSortGroundDesign = {
  motifUrl,
  lineColor: "#2a6577",
} as const satisfies PlayGroundDesign;
