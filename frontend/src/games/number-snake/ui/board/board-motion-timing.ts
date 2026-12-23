export const NUMBER_SNAKE_CORD_PULL_MS = 200;
export const NUMBER_SNAKE_CORD_TUG_PEAK_OFFSET = 0.4;
/** 置いてから、つながった相手の玉がいちばん引かれるまで。 */
export const NUMBER_SNAKE_CORD_TUG_PEAK_MS =
  NUMBER_SNAKE_CORD_PULL_MS * NUMBER_SNAKE_CORD_TUG_PEAK_OFFSET;

/** クリア演出で、1の玉から最後の玉まで進む時間。広い盤面でも道をたどり終えるまでを長引かせない。 */
export const NUMBER_SNAKE_CLEAR_TRAVEL_MS = 1_100;
export const NUMBER_SNAKE_CLEAR_BEAD_MS = 360;
export const NUMBER_SNAKE_CLEAR_BEAD_PEAK_OFFSET = 0.35;
/** 道が着いてから、玉がいちばん持ち上がるまで。 */
export const NUMBER_SNAKE_CLEAR_BEAD_PEAK_MS =
  NUMBER_SNAKE_CLEAR_BEAD_MS * NUMBER_SNAKE_CLEAR_BEAD_PEAK_OFFSET;
/** 道をたどり終え、1本になった全体が持ち上がり始めるまで。 */
export const NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS =
  NUMBER_SNAKE_CLEAR_TRAVEL_MS + 180;

/** クリア演出で、道の割合 `progress`（0〜1）に着く時刻。 */
export function getNumberSnakeClearArrivalMs(progress: number): number {
  return progress * NUMBER_SNAKE_CLEAR_TRAVEL_MS;
}
