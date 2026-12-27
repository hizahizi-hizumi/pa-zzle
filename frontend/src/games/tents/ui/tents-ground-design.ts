import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const tentsGroundDesign = {
  ...playPalette.grass.medium,
  partColors: {
    // 張らない印は、背景より濃くしたマスの上に引くので、計算した色ではマスに沈む。
    mark: "var(--play-own-color)",
  },
} as const satisfies PlayGroundDesign;
