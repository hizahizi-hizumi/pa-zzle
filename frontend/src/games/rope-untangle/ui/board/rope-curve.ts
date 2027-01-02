import {
  getDistance,
  getRopeControlPoint,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";

/** ロープの真ん中を通る2次曲線。 */
export type RopeCurve = {
  from: RopeUntanglePoint;
  control: RopeUntanglePoint;
  to: RopeUntanglePoint;
};

export function createRopeCurve(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): RopeCurve {
  return { from, control: getRopeControlPoint(from, to), to };
}

export function getRopeCurvePath({ from, control, to }: RopeCurve): string {
  return `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`;
}

/** `position` は `from` で 0、`to` で 1。 */
export function getRopeCurvePoint(
  { from, control, to }: RopeCurve,
  position: number,
): RopeUntanglePoint {
  function blend(start: number, middle: number, end: number): number {
    const rest = 1 - position;
    return (
      rest ** 2 * start + 2 * position * rest * middle + position ** 2 * end
    );
  }
  return {
    x: blend(from.x, control.x, to.x),
    y: blend(from.y, control.y, to.y),
  };
}

export function movePoint(
  { x, y }: RopeUntanglePoint,
  direction: RopeUntanglePoint,
  distance: number,
): RopeUntanglePoint {
  return { x: x + direction.x * distance, y: y + direction.y * distance };
}

export function mixPoints(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
  share: number,
): RopeUntanglePoint {
  return {
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  };
}

/** `from` から `to` への向き。長さは 1。 */
export function getDirection(
  from: RopeUntanglePoint,
  to: RopeUntanglePoint,
): RopeUntanglePoint {
  const distance = getDistance(from, to) || 1;
  return { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
}

const boardCenter: RopeUntanglePoint = {
  x: ROPE_UNTANGLE_BOARD_WIDTH / 2,
  y: ROPE_UNTANGLE_BOARD_HEIGHT / 2,
};

/** ロープの両端を結ぶ線に直角で、盤の中心のほうを向く向き。長さは 1。 */
export function getSagDirection({ from, to }: RopeCurve): RopeUntanglePoint {
  const along = getDirection(from, to);
  const middle = mixPoints(from, to, 0.5);
  const sideways = { x: -along.y, y: along.x };
  const towardCenter =
    (boardCenter.x - middle.x) * sideways.x +
    (boardCenter.y - middle.y) * sideways.y;
  return towardCenter >= 0 ? sideways : { x: -sideways.x, y: -sideways.y };
}
