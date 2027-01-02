import { getBridgesNetwork } from "@/games/bridges/puzzle/board";
import { bridgesFigureParts } from "@/games/bridges/ui/board/BridgesFigure";
import {
  type BoardView,
  getEdgeViewSegment,
  ISLAND_RADIUS,
} from "@/games/bridges/ui/board/board-geometry";
import { playWipe, WIPE_SLANT, type WipeDirection } from "@/games/rule-motion";

/** 引き始めた島から相手の島の端まで境目を1回通し、橋と両端の島を、前の姿から今の姿へ替える。 */
export function playBridgeMotion(
  figure: SVGSVGElement | null,
  view: BoardView,
  edge: number,
  originIsland: number,
): Animation[] {
  if (!figure) {
    return [];
  }
  const { from, orientation } = getBridgesNetwork(view.board).edges[edge]!;
  const { start, end } = getEdgeViewSegment(view, edge);
  const startsAtFrom = originIsland === from;
  const direction: WipeDirection =
    orientation === "horizontal"
      ? startsAtFrom
        ? "right"
        : "left"
      : startsAtFrom
        ? "down"
        : "up";
  const horizontal = orientation === "horizontal";
  const across = 2 * ISLAND_RADIUS;
  // 引き始めた島の上を通る間は何も替わって見えないので、境目の真ん中を、島の、橋が出る側の縁から通し始める。
  const nearInset =
    ISLAND_RADIUS + (across * (horizontal ? WIPE_SLANT : 1 / WIPE_SLANT)) / 2;
  const [low, high] = horizontal ? [start.x, end.x] : [start.y, end.y];
  const along = {
    start: startsAtFrom ? low + nearInset : low - ISLAND_RADIUS,
    length: high - low + ISLAND_RADIUS - nearInset,
  };
  const box = horizontal
    ? {
        left: along.start,
        top: start.y - ISLAND_RADIUS,
        width: along.length,
        height: across,
      }
    : {
        left: start.x - ISLAND_RADIUS,
        top: along.start,
        width: across,
        height: along.length,
      };
  function wipe(selector: string, disappear: boolean): Animation[] {
    return [...figure!.querySelectorAll(selector)].flatMap(
      (element) =>
        playWipe(element, {
          direction,
          disappear,
          box,
          referenceBox: "view-box",
        }) ?? [],
    );
  }
  return [
    ...wipe(`[${bridgesFigureParts.bridgeEdge}="${edge}"]`, false),
    ...wipe(`[${bridgesFigureParts.uncoveredDots}]`, false),
    ...wipe(`[${bridgesFigureParts.previous}]`, true),
  ];
}
