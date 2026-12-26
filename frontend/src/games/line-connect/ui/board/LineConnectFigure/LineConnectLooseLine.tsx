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

const TIP_RING_RADIUS = 0.15;
const TIP_RING_WIDTH = 0.07;

/** まだつながっていない線。進んだ向きに1目ずつ並ぶ縫い目で、両側から引いた線が隣どうしになってもつながって見えないよう、先端に糸の輪を残す。 */
export function LineConnectLooseLine({
  board,
  line,
  path,
  held,
}: LineConnectLooseLineProps) {
  const color = getLineConnectLineColor(line);
  const tip = getLineConnectCellCenter(board, path.at(-1)!);
  return (
    <g data-line={line} data-cells={path.join("-")}>
      <LineConnectRunningStitch
        board={board}
        path={path}
        color={color}
        held={held}
      />
      {held ? null : (
        <circle
          cx={tip.x}
          cy={tip.y}
          r={TIP_RING_RADIUS}
          stroke={color}
          strokeWidth={TIP_RING_WIDTH}
          fill={LINE_CONNECT_CLOTH_COLOR}
        />
      )}
    </g>
  );
}
