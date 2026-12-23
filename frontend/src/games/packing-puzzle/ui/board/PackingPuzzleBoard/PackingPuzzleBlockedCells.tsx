import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getCellPoint,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type PackingPuzzleBlockedCellsProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

const CELL_INSET_RATIO = 0.1;
/** どの色の菓子の上でも境が見えるよう、明るい縁を濃い縁で囲む。 */
const EDGE_WIDTH_RATIO = 0.07;

/** 置けない所で離したときに、つかえたマスを示して消える。離したピースが上を去って手元へ戻るまでは、消え始めない。 */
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
        className="pointer-events-none absolute z-10 animate-out border-(--packing-blocked-edge) fade-out-0 fill-mode-forwards delay-700 duration-300"
        style={{
          left: x + inset,
          top: y + inset,
          width: cellPx - inset * 2,
          height: cellPx - inset * 2,
          borderRadius: cellPx * 0.2,
          borderWidth: cellPx * EDGE_WIDTH_RATIO,
          backgroundColor:
            "color-mix(in srgb, var(--packing-blocked) 72%, transparent)",
          boxShadow: `0 0 0 ${cellPx * EDGE_WIDTH_RATIO * 0.5}px var(--packing-blocked)`,
        }}
      />
    );
  });
}
