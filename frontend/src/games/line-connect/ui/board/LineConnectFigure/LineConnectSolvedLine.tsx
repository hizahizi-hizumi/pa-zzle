import { playFigureProportions } from "@/components/play-figure-proportions";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_SOLVED_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

type LineConnectSolvedLineProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
};

/** 完成した盤面で、つながった線に重ねる、丸から丸までを白くたどる線。 */
export function LineConnectSolvedLine({
  board,
  line,
  route,
}: LineConnectSolvedLineProps) {
  const thread = { d: describeLineConnectThread(board, route), fill: "none" };
  return (
    <>
      <path
        {...thread}
        {...{ [lineConnectFigureParts.solvedThread]: line }}
        className="stroke-play-own"
        strokeWidth={LINE_CONNECT_SOLVED_THREAD_WIDTH}
      />
      <path
        {...thread}
        {...{ [lineConnectFigureParts.clearTrace]: line }}
        pathLength={1}
        className="stroke-play-touch"
        strokeWidth={playFigureProportions.solvedLightWidth}
      />
    </>
  );
}
