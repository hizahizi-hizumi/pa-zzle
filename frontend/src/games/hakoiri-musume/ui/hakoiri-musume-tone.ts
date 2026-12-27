export const hakoiriMusumeToneClassNames = {
  /** 目標の駒が抜け切ったときに出口から箱の中へ差す光。出口から離れるほど薄れる。 */
  exitLight: {
    bottom:
      "origin-bottom bg-[radial-gradient(ellipse_70%_100%_at_50%_100%,var(--play-touch),transparent_85%)]",
    top: "origin-top bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,var(--play-touch),transparent_85%)]",
    right:
      "origin-right bg-[radial-gradient(ellipse_100%_70%_at_100%_50%,var(--play-touch),transparent_85%)]",
    left: "origin-left bg-[radial-gradient(ellipse_100%_70%_at_0%_50%,var(--play-touch),transparent_85%)]",
  },
  targetMark: "fill-play-touch",
} as const;

/** 目標の駒の色。娘が2人なら、その駒を運ぶ出口の両側の縁にも使う。並びは目標の番号。 */
export const targetPieceColors = [
  "var(--play-own-color)",
  "color-mix(in oklab, var(--play-own-color) 68%, black)",
] as const;
