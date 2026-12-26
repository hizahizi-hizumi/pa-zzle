import { memo, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import type { BoardLayout } from "@/games/packing-puzzle/ui/board/board-geometry";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";

type PackingPuzzleFrameFloorProps = {
  frame: PackingPuzzleFrame;
  layout: BoardLayout;
  /** ピースが載っているマス。 */
  coveredCells: readonly PackingPuzzleCell[];
};

/** 置けるマスどうしの間に引く、マスの区切り。ピースの載ったマスどうしの間は、すき間から切れ端が見えるので引かない。 */
function createRulePath(
  frame: PackingPuzzleFrame,
  coveredCells: readonly PackingPuzzleCell[],
): string {
  function isCovered(cell: PackingPuzzleCell): boolean {
    return coveredCells.some(
      ({ row, column }) => row === cell.row && column === cell.column,
    );
  }
  return listPackingPuzzleOpenCells(frame)
    .map((cell) => {
      const { row, column } = cell;
      function needsRule(neighbor: PackingPuzzleCell): boolean {
        return (
          isPackingPuzzleOpenCell(frame, neighbor) &&
          !(isCovered(cell) && isCovered(neighbor))
        );
      }
      return [
        needsRule({ row, column: column + 1 }) ? `M${column + 1} ${row}v1` : "",
        needsRule({ row: row + 1, column }) ? `M${column} ${row + 1}h1` : "",
      ].join("");
    })
    .join("");
}

/** ピースを置けるマスだけを、枠の形に沿ってへこませた底。 */
function PackingPuzzleFrameFloorArt({
  frame,
  layout,
  coveredCells,
}: PackingPuzzleFrameFloorProps) {
  const filterId = `packing-floor-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { rowCount, columnCount } = frame;
  const { x, y, cellPx } = layout.frame;

  return (
    <svg
      aria-hidden="true"
      data-frame-floor=""
      className="pointer-events-none absolute overflow-visible"
      style={{
        left: x,
        top: y,
        width: columnCount * cellPx,
        height: rowCount * cellPx,
      }}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <PlayRecessFilter id={filterId} depth="deep" unitsPerPixel={1 / cellPx} />
      <path
        d={createStraightOutlinePath(listPackingPuzzleOpenCells(frame), 0)}
        filter={`url(#${filterId})`}
        className="fill-play-recess"
      />
      <path
        d={createRulePath(frame, coveredCells)}
        className={playPartStyles.rule}
      />
    </svg>
  );
}

export const PackingPuzzleFrameFloor = memo(PackingPuzzleFrameFloorArt);
