import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const nanpureGroundDesign = {
  ...playPalette.violet.light,
  partColors: {
    // 計算した色は、同じ色相の入れた数字と明るさが近く、見分けにくい。
    given: "color-mix(in oklab, var(--play-line-color) 20%, #1b2026)",
    // ブロックの線と見分けられるよう、マスの線を薄くする。
    rule: "color-mix(in oklab, transparent 74%, var(--play-line-color))",
    // メモの字は小さく、入れた数字と同じ明るさでは、選んだマスと同じ行・列の面の上で読みにくい。
    memo: "color-mix(in oklab, var(--play-own-color) 80%, #1b2026)",
  },
} as const satisfies PlayGroundDesign;
