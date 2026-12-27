import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getCellPoint,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleBlockedCellsProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

/** 置けない所で離したときに、つかえたマスを示して消える。離したピースが上を去って手元へ戻るまでは、消え始めない。 */
export function PackingPuzzleBlockedCells({
  layout,
  cells,
}: PackingPuzzleBlockedCellsProps) {
  const { cellPx } = layout.frame;
  // 盤面の外にはみ出したマスまで塗ると、見出しに重なる。
  const shownCells = cells.filter((cell) => getCellPoint(layout, cell).y >= 0);
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute z-10 size-px animate-out overflow-visible fade-out-0 fill-mode-forwards delay-700 duration-300"
      style={{ left: layout.frame.x, top: layout.frame.y }}
    >
      <g transform={`scale(${cellPx})`}>
        {shownCells.map((cell) => (
          <path
            key={`${cell.row},${cell.column}`}
            data-blocked-cell=""
            d={createStraightOutlinePath([cell], PIECE_FACE_INSET_CELLS)}
            // 濃いピースの上でも範囲が見えるよう、明るい線で囲む。
            className="fill-play-wrong stroke-(length:--border-width-play-line) stroke-play-touch [vector-effect:non-scaling-stroke]"
          />
        ))}
      </g>
    </svg>
  );
}
