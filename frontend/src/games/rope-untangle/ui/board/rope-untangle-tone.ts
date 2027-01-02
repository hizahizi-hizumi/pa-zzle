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
