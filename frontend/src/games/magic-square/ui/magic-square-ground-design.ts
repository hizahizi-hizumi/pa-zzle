import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/magic-square/assets/ground-motif.svg";

export const magicSquareGroundDesign = {
  motifUrl,
  groundColor: "#e2c9ba",
  lineColor: "#8a4326",
  ownColor: "oklch(0.44 0.12 48)",
  partColors: {
    // 計算した色では、合った合計の数が、選んだ列の面と背景の濃い側の上で読めない。
    done: "color-mix(in oklab, var(--play-line-color) 90%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
