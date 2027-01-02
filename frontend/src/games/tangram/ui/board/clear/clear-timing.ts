import { tangramPieces } from "@/games/tangram/puzzle/pieces";

/** 最後のピースが収まるのを待ってから、最初の1枚が光り始めるまで。 */
const CLEAR_FIRST_LIGHT_MS = 200;
/** 7枚を順に光らせる間。 */
const CLEAR_LIGHT_INTERVAL_MS = 110;
/** 1枚が光って、元の色に戻るまで。半ばでいちばん明るくなる。 */
export const CLEAR_LIGHT_DURATION_MS = 420;

export function getClearLightStartMs(order: number): number {
  return CLEAR_FIRST_LIGHT_MS + order * CLEAR_LIGHT_INTERVAL_MS;
}

export function getClearLightPeakMs(order: number): number {
  return getClearLightStartMs(order) + CLEAR_LIGHT_DURATION_MS / 2;
}

/** 最後の1枚がいちばん明るくなった、次の拍。 */
export const CLEAR_CHORD_OFFSET_MS = getClearLightPeakMs(tangramPieces.length);
/** クリアしてから、埋まった影を見せて結果へ進むまで。 */
export const CLEAR_ANIMATION_MS = 1_900;
/** 動きを減らす設定で、埋まった影を見せて結果へ進むまで。光を待つ時間を除く。 */
export const CLEAR_REDUCED_MOTION_HOLD_MS = 900;
