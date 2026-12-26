import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/hakoiri-musume/assets/ground-motif.svg";

export const hakoiriMusumeGroundDesign = {
  motifUrl,
  motifScale: 1,
  groundColor: "#cfcba0",
  lineColor: "#66390f",
  ownColor: "oklch(0.52 0.11 75)",
  partColors: {
    // 箱の底。背景の濃い側と隣り合っても、物が入る所に見える濃さにする。
    recess:
      "color-mix(in oklab, var(--play-ground-color) 84%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
