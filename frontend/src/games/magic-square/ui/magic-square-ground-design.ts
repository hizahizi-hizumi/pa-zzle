import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const magicSquareGroundDesign = {
  ...playPalette.magenta.light,
  partColors: {
    // 計算した色は、同じ色相の置いた数と明るさが近く、見分けにくい。
    given: "color-mix(in oklab, var(--play-line-color) 20%, #1b2026)",
    // メモの字は小さく、置いた数と同じ明るさでは、選んだ列の面の上で読みにくい。
    memo: "color-mix(in oklab, var(--play-own-color) 80%, #1b2026)",
  },
} as const satisfies PlayGroundDesign;
