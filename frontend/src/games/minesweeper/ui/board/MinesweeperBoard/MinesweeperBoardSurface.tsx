import { useId, useMemo } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { getMinesweeperPixelLength } from "@/games/minesweeper/ui/board/board-geometry";
import { buildTurfPath } from "@/games/minesweeper/ui/board/MinesweeperBoard/MinesweeperBoardSurface/turf-path";
import { minesweeperToneClassNames } from "@/games/minesweeper/ui/board/minesweeper-tone";

type MinesweeperBoardSurfaceProps = {
  rows: number;
  columns: number;
  cells: readonly MinesweeperVisibleCell[];
};

function buildRulePath(rows: number, columns: number): string {
  return [
    ...Array.from({ length: columns - 1 }, (_, i) => `M${i + 1} 0v${rows}`),
    ...Array.from({ length: rows - 1 }, (_, i) => `M0 ${i + 1}h${columns}`),
  ].join("");
}

/** 伏せたマスは1枚の芝として敷き、開いたマスは芝の下のへこんだ面として見せる。 */
export function MinesweeperBoardSurface({
  rows,
  columns,
  cells,
}: MinesweeperBoardSurfaceProps) {
  const id = `minesweeper-surface-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const unitsPerPixel = getMinesweeperPixelLength(columns);
  const turfPath = useMemo(
    () =>
      buildTurfPath(rows, columns, (row, column) => {
        const state = cells[row * columns + column]!.state;
        return state === "hidden" || state === "flagged";
      }),
    [rows, columns, cells],
  );
  const rulePath = buildRulePath(rows, columns);

  return (
    <svg
      viewBox={`0 0 ${columns} ${rows}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <defs>
        <PlayRecessFilter
          id={`${id}-recess`}
          depth="deep"
          unitsPerPixel={unitsPerPixel}
        />
        <clipPath id={`${id}-board`}>
          <rect width={columns} height={rows} />
        </clipPath>
        <clipPath id={`${id}-turf`}>
          <path d={turfPath} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-board)`}>
        <g filter={`url(#${id}-recess)`}>
          <g clipPath={`url(#${id}-board)`}>
            <path
              d={`M0 0h${columns}v${rows}h${-columns}z${turfPath}`}
              fillRule="evenodd"
              className={minesweeperToneClassNames.opened}
            />
            {cells.map(({ state }, cellIndex) =>
              state === "steppedMine" ? (
                <rect
                  // biome-ignore lint/suspicious/noArrayIndexKey: マスの場所そのものを指す。
                  key={cellIndex}
                  x={cellIndex % columns}
                  y={Math.floor(cellIndex / columns)}
                  width={1}
                  height={1}
                  className={playPartStyles.wrongFace}
                />
              ) : null,
            )}
          </g>
        </g>
        <path d={rulePath} className={playPartStyles.rule} />
        <path d={turfPath} className={minesweeperToneClassNames.turf} />
        <g clipPath={`url(#${id}-turf)`}>
          <path d={rulePath} className={minesweeperToneClassNames.turfRule} />
        </g>
      </g>
    </svg>
  );
}
