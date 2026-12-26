import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const magicSquareGroundDesign = {
  groundColor: "#e2c9ba",
  lineColor: "#8a4326",
  ownColor: "oklch(0.47 0.14 52)",
  partColors: {
    // 計算した色は茶を帯び、同じ茶の、置いた数と見分けにくい。
    given: "color-mix(in oklab, #8a4326 20%, #1b2026)",
    // メモの字は小さく、置いた数と同じ明るさでは、選んだ列の面の上で読みにくい。
    memo: "color-mix(in oklab, var(--play-own-color) 72%, #1b2026)",
    // 計算した色は赤みを帯びていて、合った合計が間違いの赤に見える。
    done: "color-mix(in oklab, var(--play-given) 62%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
