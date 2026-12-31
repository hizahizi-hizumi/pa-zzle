export const hakoiriMusumeToneClassNames = {
  targetMark: "fill-play-touch",
} as const;

/** 目標の駒の色。娘が2人なら、その駒を運ぶ出口の両側の縁にも使う。並びは目標の番号。 */
export const targetPieceColors = [
  "var(--play-own-color)",
  "color-mix(in oklab, var(--play-own-color) 68%, black)",
] as const;
