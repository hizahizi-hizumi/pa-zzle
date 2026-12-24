import { memo } from "react";

import {
  isPackingPuzzleOpenCell,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import type { BoardLayout } from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleNestProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
  /** ピースを詰めたマス。始めから入っている丸いクッキーのマスは含めない。 */
  packedCells: readonly PackingPuzzleCell[];
  /** 描き始めてから、影を見せるまでの時間。 */
  delayMs?: number;
};

/** 空いたマスに面した縁では、影がクッキーの縁からはみ出さないよう引っ込める。 */
const OPEN_SIDE_INSET_CELLS = 0.09;

/** 詰まった所の底に落ちる影。クッキーの縁の波の谷から、缶の紙の代わりに見える。クッキーと一緒に動かさない。 */
function PackingPuzzleNestArt({
  frame,
  layout,
  packedCells,
  delayMs = 0,
}: PackingPuzzleNestProps) {
  const { rowCount, columnCount } = frame;
  const packedKeys = new Set(
    packedCells.map(({ row, column }) => `${row},${column}`),
  );
  // 缶の壁に面した縁は引っ込めないよう、枠の1マス外まで影のある所として囲む。
  const shadedCells = Array.from({ length: rowCount + 2 }, (_, rowIndex) =>
    Array.from({ length: columnCount + 2 }, (__, columnIndex) => ({
      row: rowIndex - 1,
      column: columnIndex - 1,
    })),
  )
    .flat()
    .filter(
      (cell) =>
        !isPackingPuzzleOpenCell(frame, cell) ||
        packedKeys.has(`${cell.row},${cell.column}`),
    );
  const { x, y, cellPx } = layout.frame;
  return (
    <svg
      aria-hidden="true"
      data-nest=""
      className="packing-nest pointer-events-none absolute overflow-hidden"
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
        animationDelay: `${delayMs}ms`,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <path
        d={createStraightOutlinePath(shadedCells, OPEN_SIDE_INSET_CELLS)}
        fill="var(--packing-nest)"
      />
    </svg>
  );
}

export const PackingPuzzleNest = memo(PackingPuzzleNestArt);
