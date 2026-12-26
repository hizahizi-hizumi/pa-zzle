import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/reflection/assets/ground-motif.svg";

export const reflectionGroundDesign = {
  motifUrl,
  lineColor: "#4f3f96",
} as const satisfies PlayGroundDesign;
