import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/minesweeper/assets/ground-motif.svg";

export const minesweeperGroundDesign = {
  motifUrl,
  lineColor: "#5b6420",
} as const satisfies PlayGroundDesign;
