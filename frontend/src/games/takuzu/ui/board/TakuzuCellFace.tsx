import { playFigureProportions } from "@/components/play-figure-proportions";
import type { TakuzuCell } from "@/games/takuzu/puzzle/board";

export type TakuzuCellFaceSize = "board" | "figure" | "symbol";

const viewBoxes = {
  board: "0 0 18 18",
  figure: "0 0 18 18",
  // 文に添える記号では、空いたマスの点を省き、数字を大きく見せる。
  symbol: "2 2 14 14",
} as const satisfies Record<TakuzuCellFaceSize, string>;

const CELL_CENTER = 9;
const EMPTY_DOT_RADIUS = playFigureProportions.dotRadius * CELL_CENTER * 2;

const DIGIT_HEIGHT = 11.8;
const ZERO_STROKE_WIDTH = 2.2;
const ONE_WIDTH = 4.8;

type TakuzuCellFaceProps = {
  cell: TakuzuCell;
  given: boolean;
  size: TakuzuCellFaceSize;
};

export function TakuzuCellFace({ cell, given, size }: TakuzuCellFaceProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBoxes[size]}
      className="block size-full"
    >
      {cell === null && size !== "symbol" ? (
        <circle
          data-takuzu-empty-dot=""
          cx={CELL_CENTER}
          cy={CELL_CENTER}
          r={EMPTY_DOT_RADIUS}
          className="fill-play-dot"
        />
      ) : null}
      {cell === null ? null : (
        <g data-takuzu-digit="">
          {cell === "a" ? (
            <circle
              cx={CELL_CENTER}
              cy={CELL_CENTER}
              r={(DIGIT_HEIGHT - ZERO_STROKE_WIDTH) / 2}
              fill="none"
              stroke="currentColor"
              strokeWidth={ZERO_STROKE_WIDTH}
            />
          ) : (
            <rect
              x={CELL_CENTER - ONE_WIDTH / 2}
              y={CELL_CENTER - DIGIT_HEIGHT / 2}
              width={ONE_WIDTH}
              height={DIGIT_HEIGHT}
              fill="currentColor"
            />
          )}
        </g>
      )}
    </svg>
  );
}
