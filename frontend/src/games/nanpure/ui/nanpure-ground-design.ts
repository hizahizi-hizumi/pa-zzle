import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/nanpure/assets/ground-motif.svg";

export const nanpureGroundDesign = {
  motifUrl,
  groundColor: "#dcd5e8",
  lineColor: "#5f4499",
  ownColor: "oklch(0.5 0.19 298)",
  // 計算した色は紫を帯び、同じ紫の、入れた数字と見分けにくい。
  partColors: { given: "color-mix(in oklab, #5f4499 15%, #1b2026)" },
} as const satisfies PlayGroundDesign;
