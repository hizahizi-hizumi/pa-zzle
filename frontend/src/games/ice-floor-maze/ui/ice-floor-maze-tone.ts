export const iceFloorMazeTone = {
  /** 外側の壁・岩・もろい岩・雪山。 */
  stopper: "var(--play-fixed)",
  rubble: "var(--play-wall)",
  // 白いひびが見える濃さにする。背景の色をそのまま濃くするだけでは水面と似るので、鮮やかさも上げる。
  thinIce:
    "oklch(from var(--play-ground-color) calc(l - 0.1) min(c + 0.045, 0.115) h)",
  thinIceCrack: "var(--play-touch)",
  water: "var(--play-wall)",
  floorTread: "var(--play-line-color)",
  piece: "var(--play-touch)",
  pieceCenter: "var(--play-own-color)",
  goal: "var(--play-line-color)",
  trail: "var(--play-rule-strong)",
} as const;
