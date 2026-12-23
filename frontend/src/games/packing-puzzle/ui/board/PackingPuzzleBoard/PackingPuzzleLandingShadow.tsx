import type {
  PackingPuzzleCell,
  PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  type BoardLayout,
  getCellPoint,
} from "@/games/packing-puzzle/ui/board/board-geometry";
import {
  COOKIE_CRINKLE_WIDTH_CELLS,
  COOKIE_EDGE_INSET_CELLS,
  createCrinkledOutlinePath,
  createStraightOutlinePath,
} from "@/games/packing-puzzle/ui/board/cell-outline";
import {
  landingColors,
  usePrototypeWorldId,
} from "@/games/packing-puzzle/ui/world-prototype/world-store";

type PackingPuzzleLandingShadowProps = {
  layout: BoardLayout;
  shape: PackingPuzzleShape;
  landing: PackingPuzzleCell;
};

/** 今離したら入る所に落ちる、運んでいるクッキーの影。入る所が無ければ出さない。 */
export function PackingPuzzleLandingShadow({
  layout,
  shape,
  landing,
}: PackingPuzzleLandingShadowProps) {
  const worldId = usePrototypeWorldId();
  const { rowCount, columnCount, cells } = shape;
  const { x, y } = getCellPoint(layout, landing);
  const { cellPx } = layout.frame;
  return (
    <svg
      aria-hidden="true"
      data-landing-shadow=""
      className="pointer-events-none absolute"
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <path
        d={
          worldId === "now"
            ? createCrinkledOutlinePath(
                cells,
                COOKIE_EDGE_INSET_CELLS,
                COOKIE_CRINKLE_WIDTH_CELLS,
              )
            : createStraightOutlinePath(cells, 0.03)
        }
        fill={landingColors[worldId]}
      />
    </svg>
  );
}
