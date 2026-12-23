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
} from "@/games/packing-puzzle/ui/board/board-geometry";
import { packingPuzzleColors } from "@/games/packing-puzzle/ui/packing-puzzle-colors";

type CellSpotlightProps = {
  layout: BoardLayout;
  cells: readonly PackingPuzzleCell[];
};

/** 枠の中のほかのマスを薄めて、`cells` を浮かび上がらせる範囲。塗るのは共通の覆い。 */
export function CellSpotlight({ layout, cells }: CellSpotlightProps) {
  const { x, y, cellPx } = layout.frame;
  const { rowCount, columnCount } = packingPuzzleTutorialBoard.frame;
  return (
    <span
      aria-hidden="true"
      {...{ [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" }}
      className="pointer-events-none absolute"
      style={{
        ...getTutorialSpotlightAreaColorStyle(packingPuzzleColors["tin-paper"]),
        left: x,
        top: y,
        width: cellPx * columnCount,
        height: cellPx * rowCount,
      }}
    >
      {cells.map((cell) => {
        const point = getCellPoint(layout, cell);
        return (
          <span
            key={`${cell.row},${cell.column}`}
            className="absolute"
            style={{
              left: point.x - x,
              top: point.y - y,
              width: cellPx,
              height: cellPx,
            }}
          >
            <TutorialSpotlight active className="inset-0" />
          </span>
        );
      })}
    </span>
  );
}
