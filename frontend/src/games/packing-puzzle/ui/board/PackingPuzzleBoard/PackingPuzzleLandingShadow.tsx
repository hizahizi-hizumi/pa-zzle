import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getCellPoint,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";

export const landingShadowColor =
  "color-mix(in oklab, var(--play-recess) 55%, var(--play-line-color))";

type PackingPuzzleLandingShadowProps = {
  layout: BoardLayout;
  shape: PackingPuzzleShape;
  landing: PackingPuzzleCell;
};

/** 今離したら入る所に落ちる、運んでいるピースの影。入る所が無ければ出さない。 */
export function PackingPuzzleLandingShadow({
  layout,
  shape,
  landing,
}: PackingPuzzleLandingShadowProps) {
  const { rowCount, columnCount, cells } = shape;
  const { x, y } = getCellPoint(layout, landing);
  const { cellPx } = layout.frame;
  return (
    <svg
      aria-hidden="true"
      data-landing-shadow=""
      className="pointer-events-none absolute overflow-visible"
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <path
        d={createStraightOutlinePath(cells, PIECE_FACE_INSET_CELLS)}
        style={{ fill: landingShadowColor }}
      />
    </svg>
  );
}
