/** 選んだペグが、隣のペグを跳び越えて先の穴に入るまで。 */
export const JUMP_MS = 220;
/** 引いたペグが、離した所から穴に入るまで。 */
export const SETTLE_MS = 110;

/** 穴に入る音と消える音が1つに聞こえないように、入ってから消え始めるまで空ける。 */
const REMOVAL_DELAY_MS = 60;
export const REMOVAL_MS = 120;

/** 跳び始めてから、跳んだペグが穴に入る時刻と、跳び越されたペグが消え始める時刻。 */
export function getJumpTiming(dragged: boolean): {
  landingMs: number;
  removalStartMs: number;
} {
  const landingMs = dragged ? SETTLE_MS : JUMP_MS;
  return { landingMs, removalStartMs: landingMs + REMOVAL_DELAY_MS };
}

/** 跳び始めてから、盤に起きる変化が全部終わるまでの、いちばん長い時間。 */
export const JUMP_END_MS = getJumpTiming(false).removalStartMs + REMOVAL_MS;
