import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import { LineConnectThinLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectThinLine";

type LineConnectLooseLineProps = {
  board: LineConnectBoard;
  line: number;
  path: readonly number[];
  held: boolean;
};

const TIP_RING_RADIUS = 0.15;
const TIP_RING_WIDTH = 0.07;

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
      <LineConnectThinLine board={board} path={path} />
      {held ? null : (
        <circle
          cx={tip.x}
          cy={tip.y}
          r={TIP_RING_RADIUS}
          className="fill-play-ground stroke-play-own"
          strokeWidth={TIP_RING_WIDTH}
        />
      )}
    </g>
  );
}
