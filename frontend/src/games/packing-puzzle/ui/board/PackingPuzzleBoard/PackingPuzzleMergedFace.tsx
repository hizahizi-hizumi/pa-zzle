import {
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import type { BoardLayout } from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  createStraightOutlinePath,
  PIECE_FACE_INSET_CELLS,
} from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleMergedFaceProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
};

/** 完成したときにピースの下に敷き、境目のすき間を埋めて、全体を1枚に見せる面。 */
export function PackingPuzzleMergedFace({
  frame,
  layout,
}: PackingPuzzleMergedFaceProps) {
  const { rowCount, columnCount } = frame;
  const { x, y, cellPx } = layout.frame;
  return (
    <svg
      aria-hidden="true"
      data-clear="appear"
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
        d={createStraightOutlinePath(
          listPackingPuzzleOpenCells(frame),
          PIECE_FACE_INSET_CELLS,
        )}
        className="fill-play-own"
      />
    </svg>
  );
}
