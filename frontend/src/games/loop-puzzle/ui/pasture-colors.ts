import type { CSSProperties } from "react";

/**
 * 盤面で色が伝える意味の表。
 *
 * - `ground`・`ground-tuft` / `field`・`field-stripe`・`field-tuft`: 盤のまわりの草地と、盤の草
 * - `shade`: 立っている物が草に落とす影と、草の上で白を見分けるための縁
 * - `post`・`post-top`: 柵の付いていない杭
 * - `fence`・`fence-shade`: 立てた柵と、柵の付いた杭
 * - `cross`: 立てない印の ×
 * - `clue` / `clue-settled`: 立てる数の数字と、数が合った数字
 * - `violation` / `violation-ink`: 立てすぎた数字と、枝分かれした杭
 * - `highlight`: 押すと変わる所
 * - `focus`: キーボードの今の杭
 * - `lush`: 囲い終えた中の、青々とした草
 * - `wool`・`sheep-skin` / `sheep-shade`: 羊と、羊の縁と影
 */
export const pastureColors = {
  ground: "#e0f0c2",
  "ground-tuft": "#bfdb8f",
  field: "#8cc152",
  "field-stripe": "#85ba4c",
  "field-tuft": "#74a83d",
  shade: "#487726",
  post: "#8a5a2f",
  "post-top": "#c99a60",
  fence: "#ffffff",
  "fence-shade": "#b9b5a0",
  cross: "#457424",
  clue: "#15300a",
  "clue-settled": "#38641a",
  violation: "#c93a22",
  "violation-ink": "#ffffff",
  highlight: "#ffffff",
  focus: "#15300a",
  lush: "#c9ea72",
  "sheep-shade": "#a9d04f",
  wool: "#fffdf6",
  "sheep-skin": "#40352f",
} as const;

export type PastureColorName = keyof typeof pastureColors;

export const pastureColorStyle = Object.fromEntries(
  Object.entries(pastureColors).map(([name, color]) => [
    `--pasture-${name}`,
    color,
  ]),
) as CSSProperties;
