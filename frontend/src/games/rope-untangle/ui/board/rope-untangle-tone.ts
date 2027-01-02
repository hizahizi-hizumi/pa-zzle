import { playPartStyles } from "@/components/play-part-styles";

/** ロープの面の色。`stroke` に付ける。 */
export const ropeUntangleRopeTones = {
  tangled: "stroke-play-touch",
  /** ほどけたロープ。背景の上でも、重なりのあるロープの隣でも見分けられる濃さにする。 */
  untangled:
    "stroke-[color-mix(in_oklab,var(--play-ground-color)_38%,var(--play-line-color))]",
  /** 下のロープを動かせなくしているロープ。 */
  blocking: "stroke-play-wrong",
} as const;

export type RopeUntangleRopeTone = keyof typeof ropeUntangleRopeTones;

export const ropeUntangleToneClassNames = {
  end: playPartStyles.outlinedTouch,
  selectedEnd: playPartStyles.selectedFace,
  /** 選んだ端を動かせる先の穴を囲む輪。 */
  targetRing:
    "fill-none stroke-play-line stroke-(length:--border-width-play-line) [vector-effect:non-scaling-stroke]",
} as const;
