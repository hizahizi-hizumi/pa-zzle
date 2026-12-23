import type { CSSProperties } from "react";

/**
 * 盤面の色と、その意味。
 * `cord` はつながったことと、選んでいる数字が続く先。`cord-bright` は1本の道が完成したこと。`separated` は続く数字が離れていること。
 * `focus` はキーボードの居場所で、配色によらず明るい盤の上に出すので、明るい配色の `ring` と同じ色にする。
 */
export const numberSnakeTone = {
  ground: "#d5ddd8",
  tray: "#e3cfa8",
  hollow: "#cdb588",
  given: "#27435a",
  "given-ink": "#fdf8ec",
  placed: "#fffdf6",
  "placed-ink": "#27435a",
  cord: "#0f7285",
  "cord-bright": "#19a7bd",
  separated: "#b93a26",
  focus: "#484848",
} as const;

export type NumberSnakeToneName = keyof typeof numberSnakeTone;

export const numberSnakeToneStyle = Object.fromEntries(
  Object.entries(numberSnakeTone).map(([name, color]) => [
    `--bead-${name}`,
    color,
  ]),
) as CSSProperties;
