export const numberPyramidTone = {
  // 遊ぶ人が入れた数と見分けられるよう、薄くする。
  sum: "color-mix(in oklab, var(--play-own-color) 86%, var(--play-ground-color))",
  // 選んだ面の上では、計算した色では小さいメモの字が沈むので、さらに濃くする。
  memoOnSelected: "color-mix(in oklab, var(--play-own-color) 25%, #1b2026)",
  // 選んだ面の上では、背景の上の赤では明るさの差が足りないので、暗くする。
  wrongOnSelected: "color-mix(in oklab, var(--play-wrong) 75%, black)",
} as const;
