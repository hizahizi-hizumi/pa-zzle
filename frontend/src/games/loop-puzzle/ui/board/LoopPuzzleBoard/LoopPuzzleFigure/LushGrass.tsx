import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  getBoardFrame,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  createEnclosurePath,
  type FenceLoop,
} from "@/games/loop-puzzle/ui/board/fence-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";

type LushGrassProps = {
  board: LoopPuzzleBoard;
  loop: FenceLoop;
  clipId: string;
};

/** 囲い終えた中の、青々とした草。柵が閉じた所から広がる。 */
export function LushGrass({ board, loop, clipId }: LushGrassProps) {
  const closedPoint = getEdgeCenter(board, loop.edges[0] ?? 0);
  const { width, height } = getBoardFrame(board);
  return (
    <>
      <clipPath id={clipId}>
        <path d={createEnclosurePath(board, loop)} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <circle
          {...{ [loopClearParts.lushGrass]: "" }}
          cx={closedPoint.x}
          cy={closedPoint.y}
          r={Math.hypot(width, height)}
          className="origin-center fill-(--pasture-lush) [transform-box:fill-box]"
        />
      </g>
    </>
  );
}
