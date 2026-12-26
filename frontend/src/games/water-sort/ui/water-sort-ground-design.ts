import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/water-sort/assets/ground-motif.svg";

export const waterSortGroundDesign = {
  motifUrl,
  groundColor: "#c4e4ea",
  lineColor: "#2a6577",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
