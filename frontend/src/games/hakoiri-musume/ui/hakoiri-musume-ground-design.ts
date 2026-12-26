import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hakoiri-musume/assets/ground-motif.svg";

export const hakoiriMusumeGroundDesign = {
  motifUrl,
  groundColor: "#cfcba0",
  lineColor: "#66390f",
  ownColor: "oklch(0.52 0.11 75)",
} as const satisfies PlayGroundDesign;
