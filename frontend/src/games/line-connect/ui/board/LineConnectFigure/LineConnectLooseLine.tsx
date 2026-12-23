import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectRunningStitch } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectRunningStitch";
import {
  getLineConnectLineColor,
  LINE_CONNECT_CLOTH_COLOR,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectLooseLineProps = {
  board: LineConnectBoard;
  line: number;
  path: readonly number[];
  held: boolean;
};

/** まだつながっていない線。進んだ向きに1目ずつ並ぶ縫い目で、先端に糸の輪を残す。 */
export function LineConnectLooseLine({
  board,
  line,
  path,
  held,
}: LineConnectLooseLineProps) {
  const color = getLineConnectLineColor(line);
  const head = getLineConnectCellCenter(board, path.at(-1)!);
  return (
    <g data-line={line} data-cells={path.join("-")}>
      <LineConnectRunningStitch
        board={board}
        path={path}
        color={color}
        // 先端のマスでは、針に通した糸だけを見せる。
        endInset={held ? 0.5 : 0}
      />
      {held ? null : (
        <circle
          cx={head.x}
          cy={head.y}
          r={0.15}
          stroke={color}
          strokeWidth={0.09}
          fill={LINE_CONNECT_CLOTH_COLOR}
        />
      )}
    </g>
  );
}
