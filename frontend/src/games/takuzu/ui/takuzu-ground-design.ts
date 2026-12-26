import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/takuzu/assets/ground-motif.svg";

export const takuzuGroundDesign = {
  motifUrl,
  lineColor: "#245842",
} as const satisfies PlayGroundDesign;
