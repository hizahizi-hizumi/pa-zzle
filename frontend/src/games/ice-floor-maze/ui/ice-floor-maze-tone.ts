export type IceV = { ice: string; wall: number; grid: "line" | "dot" | "none"; rock: string; piece: "dark" | "white" };
export const iceV: IceV = {
  ice: "transparent",
  wall: 0.1,
  grid: "line",
  rock: "var(--play-line-color)",
  piece: "white",
  ...((globalThis as { __v?: object }).__v ?? {}),
};

export const iceFloorMazeTone = {
  ice: iceV.ice,
  /** 解けたときに、ゴールから盤面の氷へ広がって消える光。 */
  iceLight: "var(--play-touch)",
  rock: iceV.rock,
  brittleRock: iceV.rock,
  brittleRockCrack: "var(--play-ground-color)",
  rubble:
    "color-mix(in oklab, var(--play-ground-color) 72%, var(--play-line-color))",
  // 白いひびが見える濃さにする。背景の色をそのまま濃くするだけでは床と似るので、鮮やかさも上げる。
  thinIce:
    "oklch(from var(--play-ground-color) calc(l - 0.055) min(c + 0.03, 0.115) h)",
  thinIceCrack: "var(--play-touch)",
  water: "var(--play-line-color)",
  waterRipple: "var(--play-touch)",
  floor: "var(--play-ground-color)",
  floorTread: "var(--play-line-color)",
  snowMound: iceV.rock,
  piece: "var(--play-own-color)",
  goal: "var(--play-given)",
  goalSparkle: "var(--play-touch)",
  trail: "color-mix(in oklab, transparent 45%, var(--play-line-color))",
  chip: "var(--play-touch)",
  chipEdge: "var(--play-line-color)",
} as const;
