/** 詰め終わった缶をすぐ隠さず、見届けられるだけ見せてから蓋を閉める。 */
export const FILLED_TIN_HOLD_MS = 700;
export const LID_CLOSE_MS = 300;
export const LID_SEAT_MS = 160;
/** 閉まった蓋を見せてから結果へ進む。 */
const CLOSED_LID_HOLD_MS = 900;

/** クリアしてから蓋が閉まりきるまで。蓋の音はこの時刻に鳴らす。 */
export const LID_SEATED_OFFSET_MS = FILLED_TIN_HOLD_MS + LID_CLOSE_MS;
export const CLEAR_ANIMATION_MS = LID_SEATED_OFFSET_MS + CLOSED_LID_HOLD_MS;
