import type { ArrowKeyDirection } from "@/games/arrow-key-direction";
import { getHolePoints } from "@/games/rope-untangle/puzzle/board-geometry";

const steps = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
} as const satisfies Record<ArrowKeyDirection, { x: number; y: number }>;

/** 輪の上で隣り合う2つの穴のうち、矢印の向きへより進む方の穴。どちらへも進めなければ、今の穴。 */
export function findNextHole(
  holeCount: number,
  hole: number,
  direction: ArrowKeyDirection,
): number {
  const points = getHolePoints(holeCount);
  const current = points[hole]!;
  const step = steps[direction];
  function measureAdvance(neighbor: number): number {
    const point = points[neighbor]!;
    return (point.x - current.x) * step.x + (point.y - current.y) * step.y;
  }
  const clockwise = (hole + 1) % holeCount;
  const counterclockwise = (hole - 1 + holeCount) % holeCount;
  const next =
    measureAdvance(clockwise) >= measureAdvance(counterclockwise)
      ? clockwise
      : counterclockwise;
  return measureAdvance(next) > 0 ? next : hole;
}
