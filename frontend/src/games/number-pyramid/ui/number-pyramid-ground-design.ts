import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const numberPyramidGroundDesign = {
  ...playPalette.violet.medium,
  partColors: {
    // 計算した色は、小さいメモの字では、背景の濃い側で読みにくい。
    memo: "color-mix(in oklab, var(--play-own-color) 70%, #1b2026)",
  },
} as const satisfies PlayGroundDesign;
