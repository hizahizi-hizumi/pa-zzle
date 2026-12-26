import type { CSSProperties } from "react";

/**
 * 牧場の物の色の表。数字・×・柵の縁取り・間違いなど、どのゲームにもある意味の色は `play-*` を使う。
 *
 * - `field`・`field-tuft`: 盤の草
 * - `post`: 柵の付いていない杭
 * - `fence`・`fence-seam`: 立てた柵と柵の付いた杭の板と、板の継ぎ目
 * - `highlight`: 押すと変わる所
 * - `focus`: キーボードの今の杭
 * - `lush`: 囲い終えた中の、青々とした草
 * - `wool`・`sheep-skin` / `sheep-shade`: 羊と、羊の縁と影
 */
export const pastureColors = {
  field: "#b1d788",
  "field-tuft": "#8ab75e",
  post: "#6d4b24",
  fence: "#fffefb",
  "fence-seam": "#adb996",
  highlight: "#ffffff",
  focus: "#15300a",
  lush: "#c9ea72",
  "sheep-shade": "#a9d04f",
  wool: "#fffdf6",
  "sheep-skin": "#40352f",
} as const;

export const pastureColorStyle = Object.fromEntries(
  Object.entries(pastureColors).map(([name, color]) => [
    `--pasture-${name}`,
    color,
  ]),
) as CSSProperties;
