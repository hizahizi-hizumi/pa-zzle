import type { Ref } from "react";

import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  CELL_UNIT,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import { ShikakuClues } from "@/games/shikaku/ui/board/ShikakuBoard/ShikakuClues";

type ShikakuViolationProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  ref?: Ref<SVGSVGElement>;
};

const FRAME_WIDTH = 6;
const FRAME_INSET = FRAME_WIDTH / 2;

/** 決まりに反した四角に入れる、赤鉛筆の斜線と枠。 */
export function ShikakuViolation({
  board,
  rectangle,
  ref,
}: ShikakuViolationProps) {
  const left = rectangle.left * CELL_UNIT;
  const top = rectangle.top * CELL_UNIT;
  const width = rectangle.width * CELL_UNIT;
  const height = rectangle.height * CELL_UNIT;
  const cells = listShikakuRectangleCellIndices(board, rectangle).map(
    (cellIndex) => getShikakuCellPosition(board, cellIndex),
  );
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 block size-full"
      viewBox={getRectangleViewBox(rectangle)}
      preserveAspectRatio="none"
    >
      <rect
        className="fill-(--floor-plan-violated-face)"
        x={left}
        y={top}
        width={width}
        height={height}
      />
      <path
        className="stroke-(--floor-plan-violated-hatch)"
        strokeWidth={9}
        d={cells
          .map(
            ({ row, column }) =>
              `M${column * CELL_UNIT} ${row * CELL_UNIT + 50}l50 -50m50 0l-100 100m50 0l50 -50`,
          )
          .join("")}
      />
      {/* 数を数え直せるよう、マスの区切りを残す。 */}
      <path
        className="fill-none stroke-(--floor-plan-violated-line)"
        strokeWidth={3}
        d={cells
          .flatMap(({ row, column }) => [
            ...(column > rectangle.left
              ? [`M${column * CELL_UNIT} ${row * CELL_UNIT}v${CELL_UNIT}`]
              : []),
            ...(row > rectangle.top
              ? [`M${column * CELL_UNIT} ${row * CELL_UNIT}h${CELL_UNIT}`]
              : []),
          ])
          .join("")}
      />
      <rect
        className="fill-none stroke-(--floor-plan-violated-line)"
        strokeWidth={FRAME_WIDTH}
        x={left + FRAME_INSET}
        y={top + FRAME_INSET}
        width={width - FRAME_INSET * 2}
        height={height - FRAME_INSET * 2}
      />
      <ShikakuClues board={board} area={rectangle} ground="violated" />
    </svg>
  );
}
