import {
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";
import { LINE_CONNECT_CLOTH_COLOR } from "@/games/line-connect/ui/board/line-colors";

type LineConnectHeldMarkProps = {
  board: LineConnectBoard;
  cell: number;
  threadColor: string;
};

const FRAME_WIDTH_UNITS = 3;
/** 同じ色の糸や埋まったマスの上でも枠が読めるよう、両脇に見せる布の色の幅。 */
const FRAME_EDGE_WIDTH_UNITS = 1;
/** マスの境から枠の中央までの間。 */
const FRAME_INSET_UNITS = 3;
const FRAME_CORNER_UNITS = 2;
const RING_RADIUS = 0.48;

/** 握っているか選んでいるマスを囲む枠。 */
export function LineConnectHeldMark({
  board,
  cell,
  threadColor,
}: LineConnectHeldMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const unit = getLineConnectClothUnit(board);
  const frameReach = 0.5 - unit * FRAME_INSET_UNITS;
  const onButton = findLineConnectTerminalLine(board, cell) !== null;
  return (
    <g fill="none">
      {[
        {
          stroke: LINE_CONNECT_CLOTH_COLOR,
          strokeWidth: unit * (FRAME_WIDTH_UNITS + FRAME_EDGE_WIDTH_UNITS * 2),
        },
        { stroke: threadColor, strokeWidth: unit * FRAME_WIDTH_UNITS },
      ].map((style) =>
        onButton ? (
          <circle key={style.stroke} cx={x} cy={y} r={RING_RADIUS} {...style} />
        ) : (
          <rect
            key={style.stroke}
            x={x - frameReach}
            y={y - frameReach}
            width={frameReach * 2}
            height={frameReach * 2}
            rx={unit * FRAME_CORNER_UNITS}
            {...style}
          />
        ),
      )}
    </g>
  );
}
