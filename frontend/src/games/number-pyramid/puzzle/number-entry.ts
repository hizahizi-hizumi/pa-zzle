import { getNumberPyramidRowRange } from "@/games/number-pyramid/puzzle/board";

export type NumberPyramidDigit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** キーに並べる順。 */
export const NUMBER_PYRAMID_DIGITS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 0,
] as const satisfies readonly NumberPyramidDigit[];

/**
 * 桁を足すと、その段に入りうる数になるか。
 * どの段でも最大の数は最小の数の9倍以下なので、入りうる数に桁を足しても、ほかの入りうる数にはならない。
 */
export function isPartialNumberPyramidNumber(
  row: number,
  value: number,
): boolean {
  const { minimum, maximum } = getNumberPyramidRowRange(row);
  for (let scale = 10; value * scale <= maximum; scale *= 10) {
    if ((value + 1) * scale > minimum) {
      return true;
    }
  }
  return false;
}

/**
 * `writing` は続けて書いている数。桁が足りなければ足し、できあがっていれば新しい数を始める。
 * 0 から始まる数になるときは `null` を返す。
 */
export function appendNumberPyramidDigit(
  row: number,
  writing: number | null,
  digit: NumberPyramidDigit,
): number | null {
  if (writing !== null && isPartialNumberPyramidNumber(row, writing)) {
    return writing * 10 + digit;
  }
  return digit === 0 ? null : digit;
}

export function removeNumberPyramidDigit(value: number): number | null {
  return value < 10 ? null : Math.floor(value / 10);
}
