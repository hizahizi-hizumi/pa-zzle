import type { CSSProperties } from "react";

/**
 * 題材の色。
 * `body` は自分で置いた数字の節。`given-outline` は最初から見えている数字の節の縁で、濃い節どうしが交わっても触れても、道の境が読める明るさにする。
 * `body-done`・`spot-done` は、1匹の蛇になった後の、置いた数字の節と最初から見えている数字の節。
 * `focus` はキーボードの居場所で、配色によらず明るい背景の上に出すので、明るい配色の `ring` と同じ色にする。
 */
export const numberSnakeTone = {
  body: "#b5e09b",
  "given-outline": "#93ae9d",
  "body-done": "#80cc78",
  "spot-done": "#2f7f45",
  tongue: "#d8402c",
  focus: "#484848",
} as const;

export const numberSnakeToneStyle = Object.fromEntries(
  Object.entries(numberSnakeTone).map(([name, color]) => [
    `--snake-${name}`,
    color,
  ]),
) as CSSProperties;
