import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/water-sort/assets/ground-motif.svg";

export const waterSortGroundDesign = {
  motifUrl,
  motifScale: 1,
  groundColor: "#c4e4ea",
  lineColor: "#2a6577",
  ownColor: "oklch(0.5 0.12 215)",
} as const satisfies PlayGroundDesign;
