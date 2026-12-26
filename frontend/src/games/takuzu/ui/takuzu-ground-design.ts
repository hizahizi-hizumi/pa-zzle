import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/takuzu/assets/ground-motif.svg";

export const takuzuGroundDesign = {
  motifUrl,
  groundColor: "#dbd5c6",
  lineColor: "#245842",
  ownColor: "oklch(0.51 0.15 150)",
  partColors: {
    "ground-cut": "#cec7b6",
    board: "#e4f3e3",
    "wrong-face": "#f7d5cd",
    given: "#15392b",
    // 入れた数字が沈まないよう、選んだマスの面は薄くする。
    selected:
      "color-mix(in oklab, var(--play-board) 84%, var(--play-own-color))",
  },
} as const satisfies PlayGroundDesign;
