import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const kotobaAteGroundDesign = {
  ...playPalette.ochre.light,
  partColors: {
    // 入っていない文字も手がかりとして読み返すので、共通の色より濃くする。
    done: "color-mix(in oklab, var(--play-line-color) 76%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
