import {
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectHeldMarkProps = {
  board: LineConnectBoard;
  cell: number;
  threadColor: string;
};

const FRAME_WIDTH_UNITS = 3;
/** ボタンの縁の、中心からの長さ。 */
const BUTTON_EDGE_RADIUS = 0.41;

/** 握っているか選んでいるマスかボタンを、間を空けずに囲む枠。 */
export function LineConnectHeldMark({
  board,
  cell,
  threadColor,
}: LineConnectHeldMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const strokeWidth = getLineConnectClothUnit(board) * FRAME_WIDTH_UNITS;
  if (findLineConnectTerminalLine(board, cell) !== null) {
    return (
      <circle
        cx={x}
        cy={y}
        r={BUTTON_EDGE_RADIUS + strokeWidth / 2}
        fill="none"
        stroke={threadColor}
        strokeWidth={strokeWidth}
      />
    );
  }
  const side = 1 - strokeWidth;
  return (
    <rect
      x={x - side / 2}
      y={y - side / 2}
      width={side}
      height={side}
      fill="none"
      stroke={threadColor}
      strokeWidth={strokeWidth}
    />
  );
}
