import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getCellPoint,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type PackingPuzzleBlockedCellsProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

const CELL_INSET_RATIO = 0.08;

/** 置けない所で離したときに、つかえたマスを一瞬だけ示して消える。 */
export function PackingPuzzleBlockedCells({
  layout,
  cells,
}: PackingPuzzleBlockedCellsProps) {
  const { cellPx } = layout.frame;
  const inset = cellPx * CELL_INSET_RATIO;
  return cells.map((cell) => {
    const { x, y } = getCellPoint(layout, cell);
    return (
      <span
        key={`${cell.row},${cell.column}`}
        aria-hidden="true"
        data-blocked-cell=""
        className="pointer-events-none absolute z-10 animate-out bg-(--packing-blocked) fade-out-0 fill-mode-forwards delay-200 duration-500"
        style={{
          left: x + inset,
          top: y + inset,
          width: cellPx - inset * 2,
          height: cellPx - inset * 2,
          borderRadius: cellPx * 0.2,
        }}
      />
    );
  });
}
