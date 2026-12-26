/** 離したクッキーが置く所へ着くまで。 */
export const PLACE_MS = 130;
/** 着いたクッキーが、すき間に押し込まれて落ち着くまで。 */
export const PRESS_IN_MS = 200;
/** 置けない所で離したクッキーが、戻り始めるまで揺れる長さ。 */
export const REJECTION_SHAKE_MS = 220;
/** クッキーが手元へ戻り着くまで。 */
export const RETURN_MS = 260;
/** 手元へ戻るクッキーが着いて覆うまで、取った跡のへこみを残す長さ。 */
export const TRACE_HOLD_MS = REJECTION_SHAKE_MS + RETURN_MS;
