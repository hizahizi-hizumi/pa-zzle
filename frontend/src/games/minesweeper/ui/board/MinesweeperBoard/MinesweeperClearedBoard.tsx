import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { getMinesweeperPixelLength } from "@/games/minesweeper/ui/board/board-geometry";
import { MineMark } from "@/games/minesweeper/ui/board/MineMark";
import { minesweeperToneClassNames } from "@/games/minesweeper/ui/board/minesweeper-tone";
import { cn } from "@/lib/utils";

type MinesweeperClearedBoardProps = {
  rows: number;
  columns: number;
  cells: readonly MinesweeperVisibleCell[];
};

/** 解き終えた盤。マス目と数字を描かず、地雷だけを見せる。踏んだ地雷は赤いまま残す。解いた盤に重ねて現れさせる。 */
export function MinesweeperClearedBoard({
  rows,
  columns,
  cells,
}: MinesweeperClearedBoardProps) {
  const id = `minesweeper-cleared-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const mineCellIndices = cells.flatMap(({ state }, cellIndex) =>
    state === "mine" || state === "steppedMine" ? [cellIndex] : [],
  );

  return (
    <div
      className="pointer-events-none absolute inset-0"
      aria-hidden="true"
      data-clear="appear"
    >
      <svg
        viewBox={`0 0 ${columns} ${rows}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <PlayRecessFilter
            id={`${id}-recess`}
            depth="deep"
            unitsPerPixel={getMinesweeperPixelLength(columns)}
          />
          <clipPath id={`${id}-board`}>
            <rect width={columns} height={rows} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-board)`}>
          <g filter={`url(#${id}-recess)`}>
            <rect
              width={columns}
              height={rows}
              className={playPartStyles.touch}
            />
            {mineCellIndices.map((cellIndex) => (
              <rect
                key={cellIndex}
                x={cellIndex % columns}
                y={Math.floor(cellIndex / columns)}
                width={1}
                height={1}
                className={
                  cells[cellIndex]?.state === "steppedMine"
                    ? playPartStyles.wrongFace
                    : minesweeperToneClassNames.clearedMineFace
                }
              />
            ))}
          </g>
        </g>
      </svg>
      <span className={cn("absolute inset-0", playPartStyles.boardEdge)} />
      {mineCellIndices.map((cellIndex) => (
        <span
          key={cellIndex}
          className="absolute"
          style={{
            left: `${(100 * (cellIndex % columns)) / columns}%`,
            top: `${(100 * Math.floor(cellIndex / columns)) / rows}%`,
            width: `${100 / columns}%`,
            height: `${100 / rows}%`,
          }}
        >
          <MineMark />
        </span>
      ))}
    </div>
  );
}
