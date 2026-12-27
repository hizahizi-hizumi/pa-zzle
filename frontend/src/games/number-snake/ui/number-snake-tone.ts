import type { CSSProperties } from "react";

/**
 * 題材の色。
 * `completed` は、1匹の蛇になった後の胴。
 * `focus` はキーボードの居場所で、配色によらず明るい背景の上に出すので、明るい配色の `ring` と同じ色にする。
 */
export const numberSnakeTone = {
  completed: "var(--play-own-color)",
  focus: "#484848",
} as const;

export const numberSnakeToneStyle = Object.fromEntries(
  Object.entries(numberSnakeTone).map(([name, color]) => [
    `--snake-${name}`,
    color,
  ]),
) as CSSProperties;
