import {
  getDistance,
  getHolePoints,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";

/** 指の所から穴の中心まで、その穴を指しているとみなすいちばん遠い距離。盤の座標。 */
const MAXIMUM_POINTING_DISTANCE = 30;

/** 指がいる所の穴。どの穴からも離れていれば `null`。 */
export function findPointedHole(
  holeCount: number,
  point: RopeUntanglePoint,
): number | null {
  const points = getHolePoints(holeCount);
  const distances = points.map((hole) => getDistance(hole, point));
  const nearestDistance = Math.min(...distances);
  const nearestHole = distances.indexOf(nearestDistance);
  const halfSpacing = Math.min(
    ...points
      .filter((_, hole) => hole !== nearestHole)
      .map((hole) => getDistance(hole, points[nearestHole]!) / 2),
  );
  return nearestDistance <= Math.min(MAXIMUM_POINTING_DISTANCE, halfSpacing)
    ? nearestHole
    : null;
}

export const _private = { MAXIMUM_POINTING_DISTANCE };
