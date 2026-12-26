import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import motifUrl from "@/games/parking-jam/assets/ground-motif.svg";

export const parkingJamGroundDesign = {
  motifUrl,
  motifScale: 1,
  groundColor: "#b9c3c9",
  lineColor: "#33424f",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    selected: "var(--play-own-color)",
    // 灰色に近い背景では、Chromium が背景の色相を読めず、計算した色が赤みを帯びる。
    related:
      "color-mix(in oklab, var(--play-ground-color) 88%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
