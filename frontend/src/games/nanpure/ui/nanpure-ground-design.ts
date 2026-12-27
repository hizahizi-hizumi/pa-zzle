import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const nanpureGroundDesign = {
  groundColor: "#dcd5e8",
  lineColor: "#5f4499",
  ownColor: "oklch(0.43 0.19 298)",
  partColors: {
    // 計算した色は紫を帯び、同じ紫の、入れた数字と見分けにくい。
    given: "color-mix(in oklab, #5f4499 15%, #1b2026)",
    // ブロックの線と見分けられるよう、マスの線を薄くする。
    rule: "color-mix(in oklab, transparent 74%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
