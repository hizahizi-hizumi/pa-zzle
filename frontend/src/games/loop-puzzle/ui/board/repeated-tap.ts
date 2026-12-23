/** 続けて押す間隔（120〜200ms）より長い。 */
export const REPEATED_TAP_INTERVAL_MS = 300;

/** 同じ所を続けて押すときの指のずれより大きく、点の間隔（40px 前後）の半分より小さい。 */
export const REPEATED_TAP_DISTANCE_PX = 12;

export type EdgeTap = {
  /** どの辺とも言えない所を押したときは `null`。 */
  edge: number | null;
  clientX: number;
  clientY: number;
  timeStamp: number;
};

/** 続けて押した2回目がずれて、隣の辺や、どの辺とも言えない所に入っても、同じ辺を押したとみなす。 */
export function resolveTappedEdge(
  previous: EdgeTap | null,
  tap: EdgeTap,
): number | null {
  const repeated =
    previous !== null &&
    previous.edge !== null &&
    tap.timeStamp - previous.timeStamp <= REPEATED_TAP_INTERVAL_MS &&
    Math.hypot(
      tap.clientX - previous.clientX,
      tap.clientY - previous.clientY,
    ) <= REPEATED_TAP_DISTANCE_PX;
  return repeated ? previous.edge : tap.edge;
}
