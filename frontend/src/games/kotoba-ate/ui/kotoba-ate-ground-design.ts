import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/kotoba-ate/assets/ground-motif.svg";

export const kotobaAteGroundDesign = {
  motifUrl,
  groundColor: "#b5cbd3",
  lineColor: "#2b5261",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    // 入っていない文字も手がかりとして読み返すので、共通の色より濃くする。
    done: "color-mix(in oklab, transparent 20%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
