import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_SOLVED_THREAD_WIDTH,
  LINE_CONNECT_THREAD_UNIT,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

type LineConnectSolvedLineProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
};

const TRACE_WIDTH = 0.07;

/** 完成した盤面で、つながった線に重ねる、丸から丸までを白くたどる線。 */
export function LineConnectSolvedLine({
  board,
  line,
  route,
}: LineConnectSolvedLineProps) {
  const thread = { d: describeLineConnectThread(board, route), fill: "none" };
  return (
    <g transform={`scale(${1 / LINE_CONNECT_THREAD_UNIT})`}>
      <path
        {...thread}
        {...{ [lineConnectFigureParts.solvedThread]: line }}
        className="stroke-play-own"
        strokeWidth={
          LINE_CONNECT_SOLVED_THREAD_WIDTH * LINE_CONNECT_THREAD_UNIT
        }
      />
      <path
        {...thread}
        {...{ [lineConnectFigureParts.clearTrace]: line }}
        pathLength={1}
        className="stroke-play-touch"
        strokeWidth={TRACE_WIDTH * LINE_CONNECT_THREAD_UNIT}
      />
    </g>
  );
}
