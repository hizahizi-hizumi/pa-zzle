import {
  findLineConnectTerminalLine,
  type LineConnectBoard,
} from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import { LINE_CONNECT_CLOTH_COLOR } from "@/games/line-connect/ui/board/line-colors";

type LineConnectHeldMarkProps = {
  board: LineConnectBoard;
  cell: number;
  threadColor: string;
};

const FRAME_WIDTH = 0.085;
/** 同じ色の綱や埋まったマスの上でも枠が読めるよう、両脇に見せる布の色の幅。 */
const FRAME_EDGE_WIDTH = 0.03;
const FRAME_REACH = 0.45;
const RING_RADIUS = 0.485;

/** 握っているか選んでいるマスを囲む枠。 */
export function LineConnectHeldMark({
  board,
  cell,
  threadColor,
}: LineConnectHeldMarkProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const onButton = findLineConnectTerminalLine(board, cell) !== null;
  return (
    <g fill="none">
      {[
        {
          stroke: LINE_CONNECT_CLOTH_COLOR,
          strokeWidth: FRAME_WIDTH + FRAME_EDGE_WIDTH * 2,
        },
        { stroke: threadColor, strokeWidth: FRAME_WIDTH },
      ].map((style) =>
        onButton ? (
          <circle key={style.stroke} cx={x} cy={y} r={RING_RADIUS} {...style} />
        ) : (
          <rect
            key={style.stroke}
            x={x - FRAME_REACH}
            y={y - FRAME_REACH}
            width={FRAME_REACH * 2}
            height={FRAME_REACH * 2}
            rx={0.16}
            {...style}
          />
        ),
      )}
    </g>
  );
}
