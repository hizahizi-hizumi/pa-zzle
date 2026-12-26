import type { HakoiriMusumePieceKind } from "@/games/hakoiri-musume/puzzle/board";

export const hakoiriMusumeToneClassNames = {
  /** 目標の駒が抜け切ったときに出口に差す光。出口の外の端から、箱の中へ向けて薄れる。 */
  exitLight: {
    bottom:
      "origin-bottom bg-[radial-gradient(ellipse_70%_100%_at_50%_100%,rgb(238_150_40/0.95),rgb(238_150_40/0)_80%)]",
    top: "origin-top bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,rgb(238_150_40/0.95),rgb(238_150_40/0)_80%)]",
    right:
      "origin-right bg-[radial-gradient(ellipse_100%_70%_at_100%_50%,rgb(238_150_40/0.95),rgb(238_150_40/0)_80%)]",
    left: "origin-left bg-[radial-gradient(ellipse_100%_70%_at_0%_50%,rgb(238_150_40/0.95),rgb(238_150_40/0)_80%)]",
  },
  targetMark: "fill-[#fbe7b6]",
} as const;

/** 箱の縁と、壁のマス。 */
export const BOX_WOOD_COLOR = "#8a5c34";

/** 目標の駒と、その駒を運ぶ出口の両側の縁の漆。並びは目標の番号。 */
export const TARGET_PIECE_COLORS = ["#b93a2a", "#2f4f86"] as const;

export const woodPieceColors = {
  square: "#f5dfb8",
  vertical: "#dcaa6c",
  horizontal: "#ebc78f",
  small: "#cb9054",
  "bend-up-right": "#bd8150",
  "bend-up-left": "#bd8150",
  "bend-down-right": "#bd8150",
  "bend-down-left": "#bd8150",
} as const satisfies Record<HakoiriMusumePieceKind, string>;
