import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  LINE_CONNECT_TIP_RING_RADIUS,
} from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectThinLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectThinLine";

type LineConnectLooseLineProps = {
  board: LineConnectBoard;
  line: number;
  path: readonly number[];
  held: boolean;
};

const TIP_RING_WIDTH = 0.05;

/** まだつながっていない線。両側から引いた線が隣どうしになってもつながって見えないよう、先端に輪を残す。 */
export function LineConnectLooseLine({
  board,
  line,
  path,
  held,
}: LineConnectLooseLineProps) {
  const tip = getLineConnectCellCenter(board, path.at(-1)!);
  return (
    <g data-line={line} data-cells={path.join("-")}>
      <LineConnectThinLine
        board={board}
        path={path}
        endGap={held ? 0 : LINE_CONNECT_TIP_RING_RADIUS}
      />
      {held ? null : (
        <circle
          cx={tip.x}
          cy={tip.y}
          r={LINE_CONNECT_TIP_RING_RADIUS}
          className="fill-none stroke-play-own"
          strokeWidth={TIP_RING_WIDTH}
        />
      )}
    </g>
  );
}
