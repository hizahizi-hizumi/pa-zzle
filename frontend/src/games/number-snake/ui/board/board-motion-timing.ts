export const NUMBER_SNAKE_LINK_GROW_MS = 200;
export const NUMBER_SNAKE_TUG_PEAK_OFFSET = 0.4;
/** 置いてから、つながった相手の数字がいちばん引かれるまで。 */
export const NUMBER_SNAKE_TUG_PEAK_MS =
  NUMBER_SNAKE_LINK_GROW_MS * NUMBER_SNAKE_TUG_PEAK_OFFSET;

/** クリア演出で、しっぽの1から頭の数字まで進む時間。広い盤面でも道をたどり終えるまでを長引かせない。 */
export const NUMBER_SNAKE_CLEAR_TRAVEL_MS = 1_100;
export const NUMBER_SNAKE_CLEAR_NUMBER_MS = 360;
export const NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET = 0.35;
/** 胴が数字に着いてから、数字がいちばん大きくなるまで。 */
export const NUMBER_SNAKE_CLEAR_NUMBER_PEAK_MS =
  NUMBER_SNAKE_CLEAR_NUMBER_MS * NUMBER_SNAKE_CLEAR_NUMBER_PEAK_OFFSET;
/** 胴が頭まで通り、頭が応え始めるまで。 */
export const NUMBER_SNAKE_CLEAR_FINISH_OFFSET_MS =
  NUMBER_SNAKE_CLEAR_TRAVEL_MS + 180;

/** クリア演出で、道の割合 `progress`（0〜1）に着く時刻。 */
export function getNumberSnakeClearArrivalMs(progress: number): number {
  return progress * NUMBER_SNAKE_CLEAR_TRAVEL_MS;
}
