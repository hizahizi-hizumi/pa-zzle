import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fukumenzan/assets/ground-motif.svg";

export const fukumenzanGroundDesign = {
  motifUrl,
  groundColor: "#e6d48c",
  lineColor: "#6b5210",
  ownColor: "oklch(0.5 0.16 251)",
} as const satisfies PlayGroundDesign;
