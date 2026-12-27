import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const nurikabeGroundDesign = {
  ...playPalette.indigo.medium,
  partColors: {
    // 背景より沈めた、囲み終えた庭の面に載るので、計算した色では字が面に沈む。
    done: "color-mix(in oklab, var(--play-line-color) 78%, var(--play-ground-color))",
    // 小さい丸で描くので、計算した色では、背景の濃い側で見つけにくい。
    mark: "var(--play-own-color)",
  },
} as const satisfies PlayGroundDesign;
