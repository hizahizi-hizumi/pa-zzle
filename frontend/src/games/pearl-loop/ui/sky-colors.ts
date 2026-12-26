/**
 * 真珠・マスの点・キーボードの枠の色の表。空・糸・×・決まりを破った所など、どのゲームにもある意味の色は `play-*` を使う。
 *
 * - `cell-dot`: 糸の通っていない、真珠の無いマスの真ん中を示す点
 * - `focus`: キーボードの今のマス
 */
export const skyColors = {
  "cell-dot": "#606fb1",
  focus: "#1d2766",
  "white-pearl": "#fffefb",
  "white-pearl-shine": "#c0c8de",
  "black-pearl": "#1c2551",
  "black-pearl-shine": "#8f97af",
} as const;

/** 目立たせない物の色を、`percent` だけ残して空へ寄せる。 */
export function recedeIntoSky(color: string, percent: number) {
  return `color-mix(in srgb, ${color} ${percent}%, var(--play-ground-color))`;
}
