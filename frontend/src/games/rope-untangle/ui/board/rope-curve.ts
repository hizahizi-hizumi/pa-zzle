import {
  getDirection,
  getRopeCurvePoint,
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  type RopeCurve,
  type RopeUntanglePoint,
} from "@/games/rope-untangle/puzzle/board-geometry";

export function getRopeCurvePath({ from, control, to }: RopeCurve): string {
  return `M${from.x} ${from.y}Q${control.x} ${control.y} ${to.x} ${to.y}`;
}

/** ロープの `start` から `end` までの部分。どちらも、`from` で 0、`to` で 1。 */
export function getRopeCurveSectionPath(
  curve: RopeCurve,
  start: number,
  end: number,
): string {
  const { from, control, to } = curve;
  return getRopeCurvePath({
    from: getRopeCurvePoint(curve, start),
    control: mixPoints(
      mixPoints(from, control, start),
      mixPoints(control, to, start),
      end,
    ),
    to: getRopeCurvePoint(curve, end),
  });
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
