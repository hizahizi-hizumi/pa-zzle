import { playFigureProportions } from "@/components/play-figure-proportions";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_SOLVED_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectSolvedLineProps = {
  board: LineConnectBoard;
  route: readonly number[];
};

/** 完成した盤面で、つながった線に重ねる、真ん中に白い線を通した太い線。 */
export function LineConnectSolvedLine({
  board,
  route,
}: LineConnectSolvedLineProps) {
  const thread = {
    d: describeLineConnectThread(board, route),
    fill: "none",
  };
  return (
    <g data-clear="appear">
      <path
        {...thread}
        className="stroke-play-own"
        strokeWidth={LINE_CONNECT_SOLVED_THREAD_WIDTH}
      />
      <path
        {...thread}
        className="stroke-play-touch"
        strokeWidth={playFigureProportions.solvedLightWidth}
      />
    </g>
  );
}
