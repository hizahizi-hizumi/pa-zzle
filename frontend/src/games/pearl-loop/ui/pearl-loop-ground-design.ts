import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const pearlLoopGroundDesign = {
  ...playPalette.indigo.deep,
  partColors: {
    // 共通の濃さでは、斜めの境目の濃い側に付けた細い×が、背景との輝度比 3 に届かない。
    mark: "color-mix(in oklab, var(--play-own-color) 95%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;
