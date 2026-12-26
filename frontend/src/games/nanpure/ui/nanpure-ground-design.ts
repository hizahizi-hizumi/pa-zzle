import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const nanpureGroundDesign = {
  groundColor: "#dcd5e8",
  lineColor: "#5f4499",
  ownColor: "oklch(0.48 0.2 298)",
  partColors: {
    // 計算した色は紫を帯び、同じ紫の、入れた数字と見分けにくい。
    given: "color-mix(in oklab, #5f4499 15%, #1b2026)",
    // ブロックの線と見分けられるよう、マスの線を薄くする。
    rule: "color-mix(in oklab, transparent 74%, var(--play-line-color))",
    // メモの字は小さく、入れた数字と同じ明るさでは、選んだマスと同じ行・列の面の上で読みにくい。
    memo: "color-mix(in oklab, var(--play-own-color) 80%, #1b2026)",
  },
} as const satisfies PlayGroundDesign;
