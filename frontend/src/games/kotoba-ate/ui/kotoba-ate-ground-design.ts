import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/kotoba-ate/assets/ground-motif.svg";

export const kotobaAteGroundDesign = {
  motifUrl,
  lineColor: "#2b5261",
} as const satisfies PlayGroundDesign;
