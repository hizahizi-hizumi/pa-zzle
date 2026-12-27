import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const lightUpGroundDesign = {
  ...playPalette.blue.medium,
  partColors: {
    // 塗らない壁の上でも、マスの数と行・列を数えられる濃さにする。
    rule: "color-mix(in oklab, transparent 45%, var(--play-line-color))",
  },
} as const satisfies PlayGroundDesign;
