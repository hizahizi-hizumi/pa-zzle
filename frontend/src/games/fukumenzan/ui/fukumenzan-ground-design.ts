import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/fukumenzan/assets/ground-motif.svg";

export const fukumenzanGroundDesign = {
  motifUrl,
  groundColor: "#e6d48c",
  lineColor: "#6b5210",
  ownColor: "oklch(0.42 0.09 82)",
  partColors: {
    // 候補は選んだ面の上に小さく書くので、計算した色では字が面に沈む。
    memo: "color-mix(in oklab, var(--play-own-color) 86%, black)",
  },
} as const satisfies PlayGroundDesign;
