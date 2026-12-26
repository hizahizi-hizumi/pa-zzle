import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const parkingJamGroundDesign = {
  groundColor: "#b9c3c9",
  lineColor: "#33424f",
  ownColor: "oklch(0.5 0.16 251)",
  partColors: {
    selected: "var(--play-own-color)",
    // 灰色に近い背景では、Chromium が背景の色相を読めず、計算した色が赤みを帯びる。
    related:
      "color-mix(in oklab, var(--play-ground-color) 78%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
