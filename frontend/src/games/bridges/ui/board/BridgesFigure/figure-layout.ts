import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import type { BridgesBlockedAttempt } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import {
  type BoardPoint,
  type BoardSegment,
  type BoardView,
  getEdgeViewSegment,
} from "@/games/bridges/ui/board/board-geometry";
import {
  getFootprintHalfWidth,
  type PlankLayout,
} from "@/games/bridges/ui/board/plank-layout";

export function offsetSegment(
  { start, end }: BoardSegment,
  offset: number,
): BoardSegment {
  const horizontal = start.y === end.y;
  function shift(point: BoardPoint): BoardPoint {
    return horizontal
      ? { x: point.x, y: point.y + offset }
      : { x: point.x + offset, y: point.y };
  }
  return { start: shift(start), end: shift(end) };
}

export function getBlockedAttemptSegment(
  view: BoardView,
  { edge, island }: BridgesBlockedAttempt,
  blockingEdges: readonly number[],
  bridges: readonly BridgeCount[],
  layout: PlankLayout,
): BoardSegment {
  const whole = getEdgeViewSegment(view, edge);
  const { from } = getBridgesNetwork(view.board).edges[edge]!;
  const [start, far] =
    island === from ? [whole.start, whole.end] : [whole.end, whole.start];
  const horizontal = start.y === far.y;
  const direction = Math.sign(horizontal ? far.x - start.x : far.y - start.y);
  const stops = blockingEdges.map((blocking) => {
    const line = getEdgeViewSegment(view, blocking).start;
    const position = horizontal ? line.x : line.y;
    return (
      position -
      direction * getFootprintHalfWidth(bridges[blocking] || 1, layout)
    );
  });
  const origin = horizontal ? start.x : start.y;
  const stop =
    stops.length === 0
      ? horizontal
        ? far.x
        : far.y
      : stops.reduce((nearest, position) =>
          Math.abs(position - origin) < Math.abs(nearest - origin)
            ? position
            : nearest,
        );
  return {
    start,
    end: horizontal ? { x: stop, y: start.y } : { x: start.x, y: stop },
  };
}
