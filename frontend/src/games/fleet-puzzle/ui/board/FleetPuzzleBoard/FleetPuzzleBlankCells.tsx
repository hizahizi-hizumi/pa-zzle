import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  BLANK_SEAM_OVERLAP,
  getBlankPath,
} from "@/games/fleet-puzzle/ui/board/blank-path";
import { cn } from "@/lib/utils";

type FleetPuzzleBlankCellsProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
};

const BLANK_FADE_DURATION_MS = 140;

/** 海の上に重ねる、空白のマスの淡い面。マスごとに、今の濃さから消えるか戻るので、続けて押しても途中から次へ移る。 */
export function FleetPuzzleBlankCells({
  view: { size, cells },
}: FleetPuzzleBlankCellsProps) {
  const blankCells = new Set(
    cells.flatMap(({ mark }, cellIndex) => (mark === null ? [cellIndex] : [])),
  );
  return (
    <g className="fill-play-ground">
      {cells.map(({ mark, given }, cellIndex) =>
        given === null ? (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
            key={cellIndex}
            d={getBlankPath(size, blankCells, cellIndex, BLANK_SEAM_OVERLAP)}
            className={cn(
              "transition-opacity ease-standard motion-reduce:transition-none",
              mark !== null && "opacity-0",
            )}
            style={{ transitionDuration: `${BLANK_FADE_DURATION_MS}ms` }}
          />
        ) : null,
      )}
    </g>
  );
}
