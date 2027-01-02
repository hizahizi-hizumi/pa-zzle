import type { ArrowKeyDirection } from "@/games/arrow-key-direction";
import type { BoardPoint } from "@/games/matchstick/ui/board/board-geometry";

const directionVectors = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<ArrowKeyDirection, BoardPoint>;

/** 矢印の向きから外れた分は、その向きに進む分より遠いものとして比べる。 */
const SIDEWAYS_WEIGHT = 2;

/** 矢印の向きにあるうちで、いちばん近い所の番号。無ければ `current` のまま。 */
export function findNextTargetIndex(
  centers: readonly BoardPoint[],
  current: number,
  direction: ArrowKeyDirection,
): number {
  const origin = centers[current];
  if (origin === undefined) {
    return current;
  }
  const vector = directionVectors[direction];
  let next = current;
  let nearest = Number.POSITIVE_INFINITY;
  centers.forEach((center, index) => {
    const x = center.x - origin.x;
    const y = center.y - origin.y;
    const forward = x * vector.x + y * vector.y;
    const sideways = Math.abs(x * vector.y) + Math.abs(y * vector.x);
    const cost = forward + sideways * SIDEWAYS_WEIGHT;
    if (forward > 0 && cost < nearest) {
      nearest = cost;
      next = index;
    }
  });
  return next;
}
