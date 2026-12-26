import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectSolvedLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectSolvedLine";
import { LineConnectThickLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectThickLine";
import { LineConnectThinLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectThinLine";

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
    <g
      data-line={line}
      {...{ [LINE_CONNECT_ROUTE_CELLS_ATTRIBUTE]: route.join("-") }}
    >
      {/* 太くなっていく間だけ、まだ太くなっていない所に見せる細い線。 */}
      <g {...{ [lineConnectFigureParts.tighteningThread]: line }} opacity={0}>
        <LineConnectThinLine board={board} path={route} />
      </g>
      <LineConnectThickLine
        board={board}
        line={line}
        path={route}
        part={lineConnectFigureParts.connectedThread}
      />
      {solved && (
        <LineConnectSolvedLine board={board} line={line} route={route} />
      )}
    </g>
  );
}
