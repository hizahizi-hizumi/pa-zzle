import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const kotobaAteGroundDesign = {
  groundColor: "#b5cbd3",
  lineColor: "#2b5261",
  ownColor: "oklch(0.48 0.1 232)",
  partColors: {
    // 入っていない文字も手がかりとして読み返すので、共通の色より濃くする。
    done: "color-mix(in oklab, var(--play-line-color) 86%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
