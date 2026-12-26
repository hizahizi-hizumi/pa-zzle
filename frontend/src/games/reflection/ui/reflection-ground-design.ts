import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/reflection/assets/ground-motif.svg";

export const reflectionGroundDesign = {
  motifUrl,
  groundColor: "#cdc8e2",
  lineColor: "#4f3f96",
  ownColor: "oklch(0.5 0.19 298)",
  partColors: {
    // 合った数字も手がかりとして読み返すので、背景の濃い側でも読める濃さにする。
    done: "#6a5bb2",
    // ストックの受け皿は盤と同じ明るい面なので、地の色から作る底では暗すぎる。
    spent: "color-mix(in oklab, var(--play-board) 88%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
