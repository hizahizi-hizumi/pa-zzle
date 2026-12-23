import type { CSSProperties } from "react";

/**
 * 盤面で色が伝える意味の表。
 *
 * - `string`: 引いた線
 * - `chalk`: 引かない印の ×。たくさん集まっても、済んだ数字より目立たない明るさにする
 * - `clue` / `clue-settled`: 引く本数の数字と、本数が合った数字
 * - `violation`: 引きすぎた数字と、枝分かれした点
 * - `highlight`: 押すと変わる辺と、キーボードの今の点
 * - `string-lit` / `cloth`: クリアした輪のひもと、その中に張る布
 */
export const pinBoardColors = {
  ground: "#efdfdc",
  board: "#4a2a40",
  pin: "#d9cfd6",
  "pin-shine": "#fdfbfc",
  string: "#f6b73c",
  "string-twist": "#c9851a",
  "string-shadow": "#2c1626",
  "string-lit": "#ffe7a3",
  chalk: "#97808f",
  clue: "#fff8ec",
  "clue-settled": "#a4918f",
  violation: "#ff8f7a",
  highlight: "#ffffff",
  cloth: "#1f6f78",
} as const;

export type PinBoardColorName = keyof typeof pinBoardColors;

export const pinBoardColorStyle = Object.fromEntries(
  Object.entries(pinBoardColors).map(([name, color]) => [
    `--pin-board-${name}`,
    color,
  ]),
) as CSSProperties;
