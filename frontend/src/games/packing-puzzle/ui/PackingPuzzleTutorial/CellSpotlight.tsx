import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
  TutorialSpotlight,
} from "@/components/TutorialSpotlight";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { packingPuzzleTutorialBoard } from "@/games/packing-puzzle/tutorial/tutorial";
import {
  type BoardLayout,
  getCellPoint,
  getTinGeometry,
} from "@/games/packing-puzzle/ui/board/board-geometry";

type CellSpotlightProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

/** 隣り合うマスを抜く穴の継ぎ目に、覆いが細く残らないよう重ねる長さ（px）。 */
const HOLE_OVERLAP_PX = 1;

/** 缶の底のほかの所を薄めて、`cells` を浮かび上がらせる範囲。塗るのは共通の覆い。壁に接するマスは、壁まで抜く。 */
export function CellSpotlight({ layout, cells }: CellSpotlightProps) {
  const { frame } = packingPuzzleTutorialBoard;
  const { cellPx } = layout.frame;
  const { rect, wall, floorMargin, floorCornerRadius } = getTinGeometry(
    layout,
    frame,
  );
  const floor = { x: rect.x + wall, y: rect.y + wall };

  function getOverlap(neighbor: PackingPuzzleCell): number {
    return cells.some(
      ({ row, column }) => row === neighbor.row && column === neighbor.column,
    )
      ? HOLE_OVERLAP_PX
      : 0;
  }

  return (
    <span
      aria-hidden="true"
      {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
      className="pointer-events-none absolute"
      style={{
        ...getTutorialSpotlightAreaColorStyle("var(--packing-tin-floor)"),
        left: floor.x,
        top: floor.y,
        width: rect.width - wall * 2,
        height: rect.height - wall * 2,
        borderRadius: floorCornerRadius,
      }}
    >
      {cells.map(({ row, column }) => {
        const point = getCellPoint(layout, { row, column });
        const top = row === 0 ? floorMargin : 0;
        const left = column === 0 ? floorMargin : 0;
        const bottom =
          row === frame.rowCount - 1
            ? floorMargin
            : getOverlap({ row: row + 1, column });
        const right =
          column === frame.columnCount - 1
            ? floorMargin
            : getOverlap({ row, column: column + 1 });
        return (
          <span
            key={`${row},${column}`}
            className="absolute"
            style={{
              left: point.x - left - floor.x,
              top: point.y - top - floor.y,
              width: cellPx + left + right,
              height: cellPx + top + bottom,
            }}
          >
            <TutorialSpotlight active className="inset-0" />
          </span>
        );
      })}
    </span>
  );
}
