import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

type LineConnectUnreachedMarkProps = {
  board: LineConnectBoard;
  cell: number;
};

const REACH = 0.16;
const MARK_WIDTH = 0.08;
/** 線の上に重なっても見えるよう、白く縁取る。 */
const OUTLINE_WIDTH = 0.16;
const MARK_PATH = `M${-REACH} ${-REACH}L${REACH} ${REACH}M${-REACH} ${REACH}L${REACH} ${-REACH}`;

/** 進めなかったマスに、動きの間だけ見せる印。 */
export function LineConnectUnreachedMark({
  board,
  cell,
}: LineConnectUnreachedMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  return (
    <g
      {...{ [lineConnectFigureParts.unreachedMark]: cell }}
      transform={`translate(${x} ${y})`}
      strokeLinecap="round"
      opacity={0}
    >
      <path
        d={MARK_PATH}
        className="stroke-play-touch"
        strokeWidth={OUTLINE_WIDTH}
      />
      <path
        d={MARK_PATH}
        className="stroke-play-wrong"
        strokeWidth={MARK_WIDTH}
      />
    </g>
  );
}
