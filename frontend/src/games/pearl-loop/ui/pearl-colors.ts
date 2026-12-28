/**
 * 真珠・キーボードの枠の色の表。背景・点・糸・×・決まりを破った所など、どのゲームにもある意味の色は `play-*` を使う。
 *
 * - `focus`: キーボードの今のマス
 */
export const pearlColors = {
  focus: "var(--play-given)",
  "white-pearl": "#fffefb",
  "white-pearl-shine": "#c0c8de",
  "black-pearl": "#1c2551",
  "black-pearl-shine": "#8f97af",
} as const;

/** 目立たせない物の色を、`percent` だけ残して背景へ寄せる。 */
export function recedeIntoGround(color: string, percent: number) {
  return `color-mix(in srgb, ${color} ${percent}%, var(--play-ground-color))`;
}
