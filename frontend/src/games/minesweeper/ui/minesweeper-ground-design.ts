import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const minesweeperGroundDesign = {
  groundColor: "#cbd19c",
  lineColor: "#5b6420",
  ownColor: "oklch(0.38 0.1 125)",
  partColors: {
    // 開いたマスの白い面に載るので、背景に載る字に合わせた共通の色では、「1」の数字と見分けにくい。
    done: "color-mix(in oklab, var(--play-line-color) 50%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
