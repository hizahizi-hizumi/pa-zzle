import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_TIGHT_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectSolvedLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectSolvedLine";

type LineConnectFinishedLineProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
  solved: boolean;
};

export function LineConnectFinishedLine({
  board,
  line,
  route,
  solved,
}: LineConnectFinishedLineProps) {
  return (
    <g data-line={line} data-cells={route.join("-")}>
      <path
        d={describeLineConnectThread(board, route)}
        fill="none"
        className="stroke-play-own"
        strokeWidth={LINE_CONNECT_TIGHT_THREAD_WIDTH}
      />
      {solved && <LineConnectSolvedLine board={board} route={route} />}
    </g>
  );
}
