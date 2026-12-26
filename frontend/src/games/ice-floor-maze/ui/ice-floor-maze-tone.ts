export const iceFloorMazeTone = {
  ice: "color-mix(in oklab, var(--play-ground-color) 52%, var(--play-touch))",
  /** 解けたときに、ゴールから盤面の氷へ広がる明るさ。 */
  litIce: "var(--play-touch)",
  rock: "var(--play-wall)",
  brittleRock: "color-mix(in oklab, var(--play-wall) 76%, var(--play-touch))",
  brittleRockCrack: "var(--play-line-color)",
  rubble:
    "color-mix(in oklab, var(--play-ground-color) 72%, var(--play-line-color))",
  // 白いひびが見える濃さにする。計算で決まる濃さでは、氷ではなく床に見える。
  thinIce: "#9ccdea",
  thinIceCrack: "var(--play-touch)",
  water: "var(--play-line-color)",
  waterRipple: "var(--play-touch)",
  floor: "var(--play-ground-color)",
  floorTread: "var(--play-line-color)",
  snowMound: "color-mix(in oklab, var(--play-wall) 62%, var(--play-touch))",
  piece: "var(--play-own-color)",
  goal: "var(--play-given)",
  goalSparkle: "var(--play-touch)",
  trail: "color-mix(in oklab, transparent 45%, var(--play-line-color))",
  chip: "var(--play-touch)",
  chipEdge: "var(--play-line-color)",
} as const;
