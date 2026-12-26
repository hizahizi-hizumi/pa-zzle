import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/minesweeper/assets/ground-motif.svg";

export const minesweeperGroundDesign = {
  motifUrl,
  groundColor: "#cbd19c",
  lineColor: "#5b6420",
  ownColor: "oklch(0.6 0.19 43)",
} as const satisfies PlayGroundDesign;
