import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  LOOP_LINE_WIDTH,
  listLinePaths,
} from "@/games/loop-puzzle/ui/board/loop-geometry";

type LoopLinesProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
};

export function LoopLines({ board, edgeStates }: LoopLinesProps) {
  return (
    <g
      fill="none"
      strokeWidth={LOOP_LINE_WIDTH}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className="stroke-play-own"
    >
      {listLinePaths(board, edgeStates).map((path) => (
        <path key={path} data-line="" d={path} />
      ))}
    </g>
  );
}
