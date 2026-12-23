import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  getMistPath,
  MIST_SEAM_OVERLAP,
} from "@/games/fleet-puzzle/ui/board/mist-path";
import { cn } from "@/lib/utils";

type FleetPuzzleMistProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
};

const MIST_FADE_DURATION_MS = 140;

/** 空白のマスにかかる霧。マスごとに、今の濃さから引くか戻るので、続けて押しても途中から次へ移る。 */
export function FleetPuzzleMist({
  view: { size, cells },
}: FleetPuzzleMistProps) {
  const mistCells = new Set(
    cells.flatMap(({ mark }, cellIndex) => (mark === null ? [cellIndex] : [])),
  );
  return (
    <g className="fill-(--sea-mist)">
      {cells.map(({ mark, given }, cellIndex) =>
        given === null ? (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
            key={cellIndex}
            d={getMistPath(size, mistCells, cellIndex, MIST_SEAM_OVERLAP)}
            className={cn(
              "transition-opacity ease-standard motion-reduce:transition-none",
              mark !== null && "opacity-0",
            )}
            style={{ transitionDuration: `${MIST_FADE_DURATION_MS}ms` }}
          />
        ) : null,
      )}
    </g>
  );
}
