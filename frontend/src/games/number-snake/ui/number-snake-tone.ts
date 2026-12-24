import type { CSSProperties } from "react";

/**
 * 盤面の色と、その意味。
 * `body` は蛇の胴で、続く数字がつながったこと。`body-done` は1匹の蛇になったこと。
 * `spot` は最初から見えている数字と、頭としっぽ。`spot-done` は、1匹になって体の色になじんだ姿。`ring` は、選んでいる数字とその数字が続く先。
 * `separated` は続く数字が離れていること。`separated-soft` は、離れた置いた数字の地。
 * `focus` はキーボードの居場所で、配色によらず明るい盤の上に出すので、明るい配色の `ring` と同じ色にする。
 */
export const numberSnakeTone = {
  ground: "#dde7dd",
  board: "#f5f8f1",
  empty: "#cfdccd",
  body: "#a9d8a4",
  "body-done": "#5fbb68",
  "body-ink": "#1d4635",
  spot: "#2c6b4f",
  "spot-done": "#2f7f45",
  "spot-ink": "#ffffff",
  ring: "#c9620a",
  separated: "#c93d28",
  "separated-soft": "#f6d2c9",
  "separated-ink": "#a82e1c",
  tongue: "#d8402c",
  "eye-white": "#ffffff",
  focus: "#484848",
} as const;

export type NumberSnakeToneName = keyof typeof numberSnakeTone;

export const numberSnakeToneStyle = Object.fromEntries(
  Object.entries(numberSnakeTone).map(([name, color]) => [
    `--snake-${name}`,
    color,
  ]),
) as CSSProperties;
