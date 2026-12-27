import type { ReactNode } from "react";

import { getTentsCellPosition } from "@/games/tents/puzzle/board";
import {
  getTentsBoardLayout,
  type TentsLineNumbers,
} from "@/games/tents/ui/board/board-geometry";

type CellAreaBoxProps = {
  size: number;
  /** 一直線に並ぶマス。 */
  cellIndices: readonly number[];
  lineNumbers: TentsLineNumbers;
  children: ReactNode;
};

/** 盤面に重ねる物を、渡したマスをちょうど囲む大きさで置く箱。押しは盤面へ通す。 */
export function CellAreaBox({
  size,
  cellIndices,
  lineNumbers,
  children,
}: CellAreaBoxProps) {
  const { width, height, cellsLeft, cellsTop } = getTentsBoardLayout(
    size,
    lineNumbers,
  );
  const positions = cellIndices.map((cellIndex) =>
    getTentsCellPosition(size, cellIndex),
  );
  const rows = positions.map(({ row }) => row);
  const columns = positions.map(({ column }) => column);
  const top = Math.min(...rows);
  const left = Math.min(...columns);

  function toPercent(cells: number, span: number): string {
    return `${(cells / span) * 100}%`;
  }

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-10"
      style={{
        top: toPercent(cellsTop + top, height),
        left: toPercent(cellsLeft + left, width),
        width: toPercent(Math.max(...columns) - left + 1, width),
        height: toPercent(Math.max(...rows) - top + 1, height),
      }}
    >
      {children}
    </span>
  );
}
