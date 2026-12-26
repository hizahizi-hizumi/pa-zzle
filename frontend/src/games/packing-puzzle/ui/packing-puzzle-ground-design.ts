import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/packing-puzzle/assets/ground-motif.svg";

export const packingPuzzleGroundDesign = {
  motifUrl,
  groundColor: "#a5d0c9",
  lineColor: "#1c5b5c",
  ownColor: "oklch(0.36 0.06 50)",
  partColors: {
    // 計算した色は、背景の濃い側とほとんど同じになり、取った跡のへこみが見えない。
    recess:
      "color-mix(in oklab, var(--play-ground-color) 72%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
