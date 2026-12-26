import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tsume-shogi/assets/ground-motif.svg";

export const tsumeShogiGroundDesign = {
  motifUrl,
  groundColor: "#c5bc93",
  lineColor: "#6b4417",
  ownColor: "oklch(0.52 0.11 75)",
} as const satisfies PlayGroundDesign;
