import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  createLoopPath,
  LINE_PATH_UNIT,
  LOOP_LINE_WIDTH,
  type LoopTrace,
  listLinePaths,
  SOLVED_LOOP_LINE_WIDTH,
} from "@/games/loop-puzzle/ui/board/loop-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";

type LoopLinesProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  /** 完成していなければ `null`。 */
  loop: LoopTrace | null;
};

/** 重ねた線の太さの差が段に見えない枚数。 */
const SWELL_LAYER_COUNT = 6;

const swellLayerWidths = Array.from(
  { length: SWELL_LAYER_COUNT },
  (_, order) =>
    LOOP_LINE_WIDTH +
    ((SOLVED_LOOP_LINE_WIDTH - LOOP_LINE_WIDTH) * (order + 1)) /
      SWELL_LAYER_COUNT,
);

export function LoopLines({ board, edgeStates, loop }: LoopLinesProps) {
  const loopPath = loop === null ? null : createLoopPath(board, loop);
  return (
    <g
      transform={`scale(${1 / LINE_PATH_UNIT})`}
      fill="none"
      strokeWidth={LOOP_LINE_WIDTH * LINE_PATH_UNIT}
      strokeLinecap="round"
      className="stroke-play-own"
    >
      {listLinePaths(board, edgeStates).map((path) => (
        <path key={path} data-line="" d={path} />
      ))}
      {loopPath !== null &&
        swellLayerWidths.map((width, order) => (
          <path
            key={width}
            {...{ [loopClearParts.swell]: order }}
            d={loopPath}
            pathLength={1}
            strokeWidth={width * LINE_PATH_UNIT}
          />
        ))}
    </g>
  );
}
