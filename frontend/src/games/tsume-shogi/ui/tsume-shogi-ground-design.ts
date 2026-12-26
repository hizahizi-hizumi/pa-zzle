import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/tsume-shogi/assets/ground-motif.svg";
import { tsumeShogiBoardSurfaceColor } from "@/games/tsume-shogi/ui/tsume-shogi-tone";

export const tsumeShogiGroundDesign = {
  motifUrl,
  groundColor: "#c5bc93",
  lineColor: "#6b4417",
  ownColor: "oklch(0.52 0.11 75)",
  // 升の色は、明るい面ではなく木の面に重ねるので、木の色に混ぜて作り直す。
  partColors: {
    board: tsumeShogiBoardSurfaceColor,
    selected:
      "color-mix(in oklab, var(--play-board) 52%, var(--play-own-color))",
    related:
      "color-mix(in oklab, var(--play-board) 78%, var(--play-own-color))",
    "wrong-face":
      "color-mix(in oklab, var(--play-board) 70%, var(--play-wrong))",
  },
} as const satisfies PlayGroundDesign;
