import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { playPalette } from "@/components/play-palette";

export const loopPuzzleGroundDesign = {
  ...playPalette.grass.deep,
  partColors: {
    // 数の合った数字も、これから使う数字と引いた線より目に入らないよう、計算した色より薄くする。
    done: "color-mix(in oklab, var(--play-line-color) 67%, var(--play-ground-color))",
    // 引いた線と同じ濃さだと、線がどこを通っているかを目で追いにくい。
    mark: "color-mix(in oklab, var(--play-own-color) 64%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;

/** 完成した輪の中の面。`play-touch` は押せる物の面の色なので使わず、背景に白を混ぜる。 */
export const loopEnclosureColor =
  "color-mix(in oklab, var(--play-ground-color) 26%, white)";
