import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  getLineConnectLineColor,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectFilledCellProps = {
  board: LineConnectBoard;
  line: number;
  cell: number;
  /** 糸の色の濃さ。`"finished"` は、全部を刺し終えた布。 */
  depth?: keyof typeof fillRatios;
};

/** 埋まったマスの色のうち、糸の色の割合（%）。 */
const fillRatios = { connected: 28, finished: 42 } as const;

/** 線の通ったマスを、糸の色で埋めた布。 */
export function LineConnectFilledCell({
  board,
  line,
  cell,
  depth = "connected",
}: LineConnectFilledCellProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  // 隣のマスとの境に布の色の筋を残さないよう、右と下のマスへ重ねる。
  const overlap = getLineConnectClothUnit(board) * 0.3;
  return (
    <rect
      x={x - 0.5}
      y={y - 0.5}
      width={x + 0.5 < board.width ? 1 + overlap : 1}
      height={y + 0.5 < board.height ? 1 + overlap : 1}
      fill={mixLineConnectColor(
        getLineConnectLineColor(line),
        fillRatios[depth],
        // 布の桃色に混ぜると、緑と青が濁って見分けにくい。
        "var(--play-touch)",
      )}
    />
  );
}
