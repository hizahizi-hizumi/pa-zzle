import { MERGE_DURATION_MS } from "@/games/make-24/ui/board/motion/merge-motion";

const TRAVEL_MS = 300;
export const CLEAR_FILL_MS = 360;
const COOL_MS = 420;
const SHINE_MS = 520;

/** 最後の札が溶け合い終わってから、鋳型へ動き出す。 */
export const CLEAR_TRAVEL_START_MS = MERGE_DURATION_MS;
export const CLEAR_TRAVEL_DURATION_MS = TRAVEL_MS;
/** 溶けた地金が鋳型に注がれ始める時刻。 */
export const CLEAR_FILL_START_MS = CLEAR_TRAVEL_START_MS + TRAVEL_MS - 60;
/** 注ぎ終わり、金色に固まり始める時刻。 */
export const CLEAR_GOLD_START_MS = CLEAR_FILL_START_MS + CLEAR_FILL_MS;
/** 鋳型が満ちていく間に鳴らす音の数。 */
export const CLEAR_POUR_NOTE_COUNT = 3;
export function getClearPourNoteMs(note: number): number {
  return CLEAR_FILL_START_MS + (CLEAR_FILL_MS * note) / CLEAR_POUR_NOTE_COUNT;
}
export const CLEAR_COOL_MS = COOL_MS;
export const CLEAR_SHINE_MS = SHINE_MS;
/** 金の延べ棒に刻まれた、遊んだ人の式を読む時間。 */
export const CLEAR_HOLD_MS = 800;
export const CLEAR_REDUCED_MOTION_HOLD_MS = 1_400;
