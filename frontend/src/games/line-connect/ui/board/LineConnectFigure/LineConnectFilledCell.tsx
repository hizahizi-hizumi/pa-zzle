import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { getLineConnectCellCenter } from "@/games/line-connect/ui/board/figure-geometry";
import {
  getLineConnectLineColor,
  LINE_CONNECT_CLOTH_COLOR,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectFilledCellProps = {
  board: LineConnectBoard;
  line: number;
  cell: number;
  /** 糸の色の濃さ。`"finished"` は、全部を刺し終えた布。 */
  depth?: keyof typeof fillRatios;
};

/** 布に残す糸の色の割合（%）。`ground` は目の間、`stitch` は目。 */
const fillRatios = {
  connected: { ground: 24, stitch: 33 },
  finished: { ground: 42, stitch: 50 },
} as const;

/** 1マスの幅に並ぶ目の数。布の織り目と同じ。 */
const STITCH_COUNT = 5;
const STITCH_INTERVAL = 1 / STITCH_COUNT;
/** 1目の中心から端までの、横と縦の長さ。 */
const STITCH_REACH = STITCH_INTERVAL * 0.26;

/** 右上がりに一直線に並ぶ目を、1本の点線にまとめる。 */
const cellStitches = Array.from(
  { length: STITCH_COUNT * 2 - 1 },
  function describeDiagonal(_, diagonal) {
    const firstColumn = Math.max(0, diagonal - (STITCH_COUNT - 1));
    const lastColumn = Math.min(diagonal, STITCH_COUNT - 1);
    function toCenter(index: number): number {
      return (index + 0.5) * STITCH_INTERVAL;
    }
    return `M${toCenter(firstColumn) - STITCH_REACH} ${toCenter(diagonal - firstColumn) + STITCH_REACH}L${toCenter(lastColumn) + STITCH_REACH} ${toCenter(diagonal - lastColumn) - STITCH_REACH}`;
  },
).join("");
const STITCH_DASH = [
  STITCH_REACH * 2 * Math.SQRT2,
  (STITCH_INTERVAL - STITCH_REACH * 2) * Math.SQRT2,
].join(" ");

/** 線の通ったマスを、細かい斜めの目で刺し埋めた布。 */
export function LineConnectFilledCell({
  board,
  line,
  cell,
  depth = "connected",
}: LineConnectFilledCellProps) {
  const { x, y } = getLineConnectCellCenter(board, cell);
  const color = getLineConnectLineColor(line);
  const { ground, stitch } = fillRatios[depth];
  return (
    <>
      <rect
        x={x - 0.5}
        y={y - 0.5}
        width={1}
        height={1}
        fill={mixLineConnectColor(color, ground, LINE_CONNECT_CLOTH_COLOR)}
        // 隣のマスとの境に、布の色の筋を残さない。
        shapeRendering="crispEdges"
      />
      <path
        transform={`translate(${x - 0.5} ${y - 0.5})`}
        d={cellStitches}
        fill="none"
        stroke={mixLineConnectColor(color, stitch, LINE_CONNECT_CLOTH_COLOR)}
        strokeWidth={STITCH_INTERVAL * 0.42}
        strokeLinecap="round"
        strokeDasharray={STITCH_DASH}
      />
    </>
  );
}
