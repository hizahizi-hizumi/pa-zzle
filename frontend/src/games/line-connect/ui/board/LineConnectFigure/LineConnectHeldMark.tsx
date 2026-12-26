import {
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectLineUnit,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectHeldMarkProps = {
  board: LineConnectBoard;
  cell: number;
  /** 下書きの線か空いたマスなら `null`。 */
  line: number | null;
};

const RING_WIDTH_UNITS = 3;
/** 丸との間に、輪だと分かる隙間を残す。 */
const RING_INNER_RADIUS = 0.41;
const TIP_RADIUS = 0.2;
const BASTING_TIP_EDGE_WIDTH = 0.06;

export function LineConnectHeldMark({
  board,
  cell,
  line,
}: LineConnectHeldMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  if (findLineConnectTerminalLine(board, cell) !== null) {
    const strokeWidth = getLineConnectLineUnit(board) * RING_WIDTH_UNITS;
    return (
      <circle
        cx={x}
        cy={y}
        r={RING_INNER_RADIUS + strokeWidth / 2}
        fill="none"
        className={line === null ? "stroke-play-line" : "stroke-play-own"}
        strokeWidth={strokeWidth}
      />
    );
  }
  return line === null ? (
    // 数字の線の先端と見分けられるよう、中を白く残す。
    <circle
      cx={x}
      cy={y}
      r={TIP_RADIUS - BASTING_TIP_EDGE_WIDTH / 2}
      className="fill-play-touch stroke-play-line"
      strokeWidth={BASTING_TIP_EDGE_WIDTH}
    />
  ) : (
    <circle cx={x} cy={y} r={TIP_RADIUS} className="fill-play-own" />
  );
}
