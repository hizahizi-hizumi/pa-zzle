import {
  findRopeAtHole,
  type RopeUntangleBoard,
  type RopeUntangleRope,
  type RopeUntangleRopes,
} from "@/games/rope-untangle/puzzle/board";

/** 輪の上で2本の端が互い違いに並ぶとき、2本は1か所で重なる。 */
export function doRopesCross(
  { holes }: RopeUntangleRope,
  { holes: otherHoles }: RopeUntangleRope,
): boolean {
  const start = Math.min(...holes);
  const end = Math.max(...holes);
  const [isFirstBetween, isSecondBetween] = otherHoles.map(
    (hole) => start < hole && hole < end,
  );
  return isFirstBetween !== isSecondBetween;
}

/** そのロープとの重なりで、上を通っているロープ。下から上の順。 */
export function listCoveringRopeIds(
  ropes: RopeUntangleRopes,
  rope: RopeUntangleRope,
): number[] {
  return ropes
    .slice(ropes.findIndex(({ id }) => id === rope.id) + 1)
    .filter((upper) => doRopesCross(rope, upper))
    .map(({ id }) => id);
}

export function countRopeCrossings(ropes: RopeUntangleRopes): number {
  return ropes.reduce(
    (count, rope) => count + listCoveringRopeIds(ropes, rope).length,
    0,
  );
}

/** どのロープとも重ならないロープ。 */
export function listUntangledRopeIds(ropes: RopeUntangleRopes): number[] {
  return ropes
    .filter((rope) => !ropes.some((other) => doRopesCross(rope, other)))
    .map(({ id }) => id);
}

/** `before` ではほかのロープと重なっていて、`after` ではどれとも重ならないロープ。 */
export function listNewlyUntangledRopeIds(
  before: RopeUntangleRopes,
  after: RopeUntangleRopes,
): number[] {
  const untangledBefore = listUntangledRopeIds(before);
  return listUntangledRopeIds(after).filter(
    (id) => !untangledBefore.includes(id),
  );
}

export function isRopeUntangleCleared(ropes: RopeUntangleRopes): boolean {
  return countRopeCrossings(ropes) === 0;
}

/**
 * ロープの端を動かせない理由。
 * - `pinned`: 端が穴に留めてある。上にロープが乗っていても、どけても動かないので、こちらだけを理由にする。
 * - `covered`: 端は動かせるが、ロープの上にほかのロープが乗っている。
 */
export type RopeUntangleEndBlock =
  | { reason: "pinned" }
  | { reason: "covered"; coveringRopeIds: readonly number[] };

/** その穴の端を動かせない理由。動かせるときと、穴が空いているときは `null`。 */
export function findRopeEndBlock(
  { pinnedHoles }: RopeUntangleBoard,
  ropes: RopeUntangleRopes,
  hole: number,
): RopeUntangleEndBlock | null {
  const rope = findRopeAtHole(ropes, hole);
  if (rope === null) {
    return null;
  }
  if (pinnedHoles.includes(hole)) {
    return { reason: "pinned" };
  }
  const coveringRopeIds = listCoveringRopeIds(ropes, rope);
  return coveringRopeIds.length === 0
    ? null
    : { reason: "covered", coveringRopeIds };
}

/** 同じ穴どうしを結ぶロープが、重なる所ですべて同じ上下になっているか。どのロープがどの番号かは比べない。 */
export function isSameRopeArrangement(
  ropes: RopeUntangleRopes,
  otherRopes: RopeUntangleRopes,
): boolean {
  const layers = ropes.map((rope) =>
    otherRopes.findIndex(({ holes }) =>
      holes.every((hole) => rope.holes.includes(hole)),
    ),
  );
  return (
    ropes.length === otherRopes.length &&
    !layers.includes(-1) &&
    ropes.every((lower, index) =>
      ropes.every(
        (upper, upperIndex) =>
          upperIndex <= index ||
          !doRopesCross(lower, upper) ||
          layers[index]! < layers[upperIndex]!,
      ),
    )
  );
}
