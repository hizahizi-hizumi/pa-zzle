/** 続けて押す間隔（120〜200ms）より長い。 */
const REPEATED_TAP_INTERVAL_MS = 300;

/** 同じ所を続けて押すときの指のずれより大きく、盤のとなり合う点やマスの間隔（40px 前後）の半分より小さい。 */
const REPEATED_TAP_DISTANCE_PX = 12;

export type LocatedTap = {
  /** 押した辺やマスの番号。どれとも言えない所を押したときは `null`。 */
  target: number | null;
  clientX: number;
  clientY: number;
  timeStamp: number;
};

/** 続けて押した2回目がずれて、隣の辺やマス、どれとも言えない所に入っても、同じ所を押したとみなす。 */
export function resolveRepeatedTap(
  previous: LocatedTap | null,
  tap: LocatedTap,
): number | null {
  const repeated =
    previous !== null &&
    previous.target !== null &&
    tap.timeStamp - previous.timeStamp <= REPEATED_TAP_INTERVAL_MS &&
    Math.hypot(
      tap.clientX - previous.clientX,
      tap.clientY - previous.clientY,
    ) <= REPEATED_TAP_DISTANCE_PX;
  return repeated ? previous.target : tap.target;
}
