import type { ShikakuBoard } from "@/games/shikaku/puzzle/board";
import { getWallWidth } from "@/games/shikaku/ui/board/board-geometry";
import type { WallSegment } from "@/games/shikaku/ui/board/ShikakuBoard/room-layout";

type ShikakuWallsProps = {
  board: ShikakuBoard;
  segments: readonly WallSegment[];
};

/** 線の色は、置く所が `stroke-*` で決める。 */
export function ShikakuWalls({ board, segments }: ShikakuWallsProps) {
  return segments.map(({ side, from, to }) => (
    <line
      key={`${side}:${from.x}:${from.y}`}
      data-room-part={
        side === "top" || side === "left" ? "first-wall" : "second-wall"
      }
      strokeWidth={getWallWidth(board)}
      pathLength={1}
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
    />
  ));
}
