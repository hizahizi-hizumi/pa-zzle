import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/minesweeper/assets/ground-motif.svg";

export const minesweeperGroundDesign = {
  motifUrl,
  groundColor: "#cbd19c",
  lineColor: "#5b6420",
  ownColor: "oklch(0.6 0.19 43)",
  partColors: {
    // 旗を間違えたかもしれないときに見直す数字なので、共通の色より濃くする。
    done: "color-mix(in oklab, transparent 30%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
