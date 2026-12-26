import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";

export const loopPuzzleGroundDesign = {
  groundColor: "#9bc573",
  lineColor: "#38662a",
  ownColor: "oklch(0.42 0.12 141)",
  partColors: {
    // 引いた線と同じ濃さだと、線がどこを通っているかを目で追いにくい。
    mark: "color-mix(in oklab, var(--play-own-color) 64%, var(--play-ground-color))",
  },
} as const satisfies PlayGroundDesign;

/** 完成した輪の中の面。`play-touch` は押せる物の面の色なので使わず、背景に白を混ぜる。 */
export const loopEnclosureColor =
  "color-mix(in oklab, var(--play-ground-color) 26%, white)";
