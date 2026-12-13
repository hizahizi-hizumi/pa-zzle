/** 札が置き元から置き先へ移る動きの長さ。札が置き先に着くのは、動き始めてからこの時間の後。 */
export const SOLITAIRE_CARD_MOVE_DURATION_MS = 200;

/** 置けない山へ札を向けて戻す動きの長さと、札がいちばん進んで置けない山に当たる時点（動きの長さに対する割合）。 */
export const SOLITAIRE_BUMP_DURATION_MS = 320;
export const SOLITAIRE_BUMP_CONTACT_OFFSET = 0.4;

/** クリアしたとき、最後の札が組札に着いてから、組札をマークの順に1つずつ照らす。照らす長さ・次の組札までの間・照らし終えてから待つ間。 */
export const SOLITAIRE_CLEAR_GLOW_DURATION_MS = 360;
export const SOLITAIRE_CLEAR_GLOW_STAGGER_MS = 140;
export const SOLITAIRE_CLEAR_HOLD_MS = 400;
