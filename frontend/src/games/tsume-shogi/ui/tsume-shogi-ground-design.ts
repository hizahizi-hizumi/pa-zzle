import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tsume-shogi/assets/ground-motif.svg";

export const tsumeShogiGroundDesign = {
  motifUrl,
  lineColor: "#6b4417",
} as const satisfies PlayGroundDesign;
