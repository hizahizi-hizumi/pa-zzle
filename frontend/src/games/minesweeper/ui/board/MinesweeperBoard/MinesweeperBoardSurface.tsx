import { useId, useMemo } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { getMinesweeperBoardGeometry } from "@/games/minesweeper/ui/board/board-geometry";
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
  const { unitsPerPixel, radius, rim } = getMinesweeperBoardGeometry(columns);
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
          <rect width={columns} height={rows} rx={radius} />
        </clipPath>
        <clipPath id={`${id}-turf`}>
          <path d={turfPath} />
        </clipPath>
      </defs>
      {/* 開いたマスの縁の光は盤の形で切るので、マスを開いても動かない盤の縁の光を別に敷く。 */}
      <rect
        x={rim}
        y={rim}
        width={columns}
        height={rows}
        rx={radius}
        className="fill-white/60"
      />
      <g clipPath={`url(#${id}-board)`}>
        <g filter={`url(#${id}-recess)`}>
          <g clipPath={`url(#${id}-board)`}>
            <path
              d={`M0 0h${columns}v${rows}h${-columns}z${turfPath}`}
              fillRule="evenodd"
              className={playPartStyles.board}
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
                  className={minesweeperToneClassNames.steppedFace}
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
        <path
          d={turfPath}
          strokeLinejoin="round"
          className="stroke-(length:--border-width-play-line) fill-none stroke-play-line [vector-effect:non-scaling-stroke]"
        />
      </g>
    </svg>
  );
}
