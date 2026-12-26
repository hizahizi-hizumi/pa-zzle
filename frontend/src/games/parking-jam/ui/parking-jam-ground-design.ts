import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const parkingJamGroundDesign = {
  groundColor: "#b9c3c9",
  lineColor: "#2a3a49",
  ownColor: "oklch(0.42 0.1 248)",
  partColors: {
    // 灰色に近い背景では、Chromium が背景の色相を読めず、計算した色が赤みを帯びるので、`play-line` と混ぜる。
    related:
      "color-mix(in oklab, var(--play-ground-color) 78%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
