import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/slide-puzzle/assets/ground-motif.svg";

export const slidePuzzleGroundDesign = {
  motifUrl,
  groundColor: "#dacbb3",
  lineColor: "#54473a",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 空白の底は、背景の濃い側と隣り合っても見分けられる濃さにする。
    recess: "#b3a48f",
  },
} as const satisfies PlayGroundDesign;
