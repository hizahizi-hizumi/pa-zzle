export const iceFloorMazeTone = {
  /** 解けたときに、ゴールから盤面の氷へ広がって消える光。 */
  iceLight: "var(--play-touch)",
  /** 外側の壁・岩・もろい岩・雪山。 */
  stopper: "var(--play-fixed)",
  rubble: "var(--play-wall)",
  // 白いひびが見える濃さにする。背景の色をそのまま濃くするだけでは水面と似るので、鮮やかさも上げる。
  thinIce:
    "oklch(from var(--play-ground-color) calc(l - 0.1) min(c + 0.045, 0.115) h)",
  thinIceCrack: "var(--play-touch)",
  water: "var(--play-wall)",
  waterRipple: "var(--play-touch)",
  floorTread: "var(--play-line-color)",
  piece: "var(--play-touch)",
  pieceCenter: "var(--play-own-color)",
  goal: "var(--play-line-color)",
  goalSparkle: "var(--play-touch)",
  trail: "var(--play-rule-strong)",
  chip: "var(--play-touch)",
  chipEdge: "var(--play-line-color)",
} as const;
