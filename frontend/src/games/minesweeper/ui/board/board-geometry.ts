/** へこみの深さは、盤の幅が 345px のときの比率で決める。 */
const BASE_BOARD_WIDTH_PX = 345;
/** 遊び方の図のような小さい盤でも、へこみがマスに対して浅くなりすぎない列の数。 */
const MIN_SCALE_COLUMNS = 10;

/** 1マスの幅を1とした、1pxの長さ。 */
export function getMinesweeperPixelLength(columns: number): number {
  return Math.max(columns, MIN_SCALE_COLUMNS) / BASE_BOARD_WIDTH_PX;
}
