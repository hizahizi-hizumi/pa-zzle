import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/reflection/assets/ground-motif.svg";

export const reflectionGroundDesign = {
  motifUrl,
  groundColor: "#cdc8e2",
  lineColor: "#4f3f96",
  ownColor: "oklch(0.5 0.19 298)",
} as const satisfies PlayGroundDesign;
