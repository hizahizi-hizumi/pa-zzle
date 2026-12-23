import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  LINE_CONNECT_PART_CELL_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectRope } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectRope";
import { LineConnectRunningStitch } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectRunningStitch";
import { getLineConnectLineColor } from "@/games/line-connect/ui/board/line-colors";

type LineConnectFinishedLineProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
};

/** つながった線。綱のように、すき間なく縫った線にする。 */
export function LineConnectFinishedLine({
  board,
  line,
  route,
}: LineConnectFinishedLineProps) {
  return (
    <g data-line={line} data-cells={route.join("-")}>
      {/* 引き締まっていく間だけ、まだ締まっていない所に見せる並縫い。 */}
      <g {...{ [lineConnectFigureParts.tighteningThread]: line }} opacity={0}>
        <LineConnectRunningStitch
          board={board}
          path={route}
          color={getLineConnectLineColor(line)}
        />
      </g>
      <LineConnectRope
        board={board}
        line={line}
        route={route}
        getPartAttributes={(layer, cell) => ({
          [layer === "thread"
            ? lineConnectFigureParts.connectedThread
            : lineConnectFigureParts.connectedStitches]: line,
          [LINE_CONNECT_PART_CELL_ATTRIBUTE]: cell,
        })}
      />
    </g>
  );
}
