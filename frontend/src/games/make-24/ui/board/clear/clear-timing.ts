import { MERGE_DURATION_MS } from "@/games/make-24/ui/board/motion/merge-motion";

/** 最後の札が溶け合い終わってから、鋳型へ動き出す。 */
export const CLEAR_TRAVEL_START_MS = MERGE_DURATION_MS;
export const CLEAR_TRAVEL_DURATION_MS = 300;
/** 地金が鋳型に入り、溶けて広がり始める時刻。 */
export const CLEAR_FILL_START_MS =
  CLEAR_TRAVEL_START_MS + CLEAR_TRAVEL_DURATION_MS;
/** 縮んだ地金と、広がり始める延べ棒を重ねておく時間。 */
export const CLEAR_HANDOVER_MS = 40;
export const CLEAR_FILL_MS = 360;
/** 鋳型が満ち、金色に固まり始める時刻。 */
export const CLEAR_GOLD_START_MS = CLEAR_FILL_START_MS + CLEAR_FILL_MS;
export const CLEAR_COOL_MS = 420;
export const CLEAR_SHINE_MS = 520;
/** 鋳型が満ちていく間に鳴らす音の数。 */
export const CLEAR_POUR_NOTE_COUNT = 3;
export function getClearPourNoteMs(note: number): number {
  return CLEAR_FILL_START_MS + (CLEAR_FILL_MS * note) / CLEAR_POUR_NOTE_COUNT;
}
/** 金の延べ棒に刻まれた、遊んだ人の式を読む時間。 */
export const CLEAR_HOLD_MS = 800;
export const CLEAR_REDUCED_MOTION_HOLD_MS = 1_400;
