import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

/** 盤は銅の硬貨なので、銅の赤みのある茶に近い色にする。 */
export const wadoKaichinGroundDesign = {
  ...playPalette.wood.deep,
  partColors: {
    // 背景が濃いので、計算した色では、選んだ漢字とキーの字が面に沈む。
    selected:
      "oklch(from var(--play-ground-color) calc(l - 0.12) min(c + 0.06, 0.115) h)",
  },
} as const satisfies PlayGroundDesign;
