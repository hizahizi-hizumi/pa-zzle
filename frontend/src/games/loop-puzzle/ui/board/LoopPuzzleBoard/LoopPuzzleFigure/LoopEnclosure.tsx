import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getBoardFrame,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  createEnclosurePath,
  type LoopTrace,
} from "@/games/loop-puzzle/ui/board/loop-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { loopEnclosureColor } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";

type LoopEnclosureProps = {
  board: LoopPuzzleBoard;
  loop: LoopTrace;
  clipId: string;
};

/** 輪の中の面。最後に変えた線の所から広がる。 */
export function LoopEnclosure({ board, loop, clipId }: LoopEnclosureProps) {
  const closedPoint = getEdgeCenter(board, loop.edges[0] ?? 0);
  const { width, height } = getBoardFrame(board);
  return (
    <>
      <clipPath id={clipId}>
        <path d={createEnclosurePath(board, loop)} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <circle
          {...{ [loopClearParts.enclosure]: "" }}
          cx={closedPoint.x}
          cy={closedPoint.y}
          r={Math.hypot(width, height)}
          style={{ fill: loopEnclosureColor }}
          className="origin-center [transform-box:fill-box]"
        />
      </g>
    </>
  );
}
