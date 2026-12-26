import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import type { BridgeCount } from "@/games/bridges/puzzle/state";
import {
  GHOST_EXTRA_WIDTH,
  REMOVAL_EXTRA_WIDTH,
} from "@/games/bridges/ui/board/BridgesFigure/figure-appearance";
import type { BridgesBlockedAttempt } from "@/games/bridges/ui/board/BridgesFigure/figure-contract";
import {
  type BoardPoint,
  type BoardSegment,
  type BoardView,
  getEdgeViewSegment,
  ISLAND_RADIUS,
} from "@/games/bridges/ui/board/board-geometry";
import {
  getFootprintHalfWidth,
  type PlankLayout,
  plankLayouts,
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

/** 横木の継ぎ目が、始点の島の岸から、終点の `endInset` だけ手前までを等分するように引く。 */
export function getSeamPath(
  { start, end }: BoardSegment,
  plankWidth: number,
  seamPitch: number,
  endInset: number,
): string {
  const horizontal = start.y === end.y;
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const direction = Math.sign(horizontal ? end.x - start.x : end.y - start.y);
  const span = length - ISLAND_RADIUS - endInset;
  const deckCount = Math.round(span / seamPitch);
  return Array.from({ length: deckCount - 1 }, (_, index) => {
    const along =
      direction * (ISLAND_RADIUS + (span * (index + 1)) / deckCount);
    return horizontal
      ? `M${start.x + along} ${start.y - plankWidth / 2}v${plankWidth}`
      : `M${start.x - plankWidth / 2} ${start.y + along}h${plankWidth}`;
  }).join("");
}

export function getGhostBridgeWidth(
  current: BridgeCount,
  compact = false,
): number {
  const layout = compact ? plankLayouts.compact : plankLayouts.regular;
  const next = ((current + 1) % 3) as BridgeCount;
  return next === 0
    ? getFootprintHalfWidth(current, layout) * 2 + REMOVAL_EXTRA_WIDTH
    : getFootprintHalfWidth(next, layout) * 2 + GHOST_EXTRA_WIDTH;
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
