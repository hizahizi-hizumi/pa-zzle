import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";
import { createShapeOutlinePath } from "@/games/packing-puzzle/ui/board/board-geometry";

type PackingPuzzlePieceFaceProps = {
  shape: PackingPuzzleShape;
  cellPx: number;
};

const PIECE_GAP_CELLS = 0.03;
const PIECE_EDGE_CELLS = 0.1;
const PIECE_HOLE_RADIUS_CELLS = 0.07;

export function PackingPuzzlePieceFace({
  shape,
  cellPx,
}: PackingPuzzlePieceFaceProps) {
  const { rowCount, columnCount, cells } = shape;
  return (
    <svg
      aria-hidden="true"
      className="block"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <path
        d={createShapeOutlinePath(
          shape,
          PIECE_GAP_CELLS + PIECE_EDGE_CELLS / 2,
        )}
        fill="var(--packing-biscuit)"
        stroke="var(--packing-biscuit-edge)"
        strokeWidth={PIECE_EDGE_CELLS}
        strokeLinejoin="round"
        // 置いたピースは、四角の空いた所ではなく、占めるマスの上だけで押させる。
        className="pointer-events-auto"
      />
      {cells.map(({ row, column }) => (
        <circle
          key={`${row},${column}`}
          cx={column + 0.5}
          cy={row + 0.5}
          r={PIECE_HOLE_RADIUS_CELLS}
          fill="var(--packing-biscuit-hole)"
          className="pointer-events-none"
        />
      ))}
    </svg>
  );
}
