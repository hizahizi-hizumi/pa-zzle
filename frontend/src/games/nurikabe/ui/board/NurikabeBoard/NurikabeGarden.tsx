import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { closedGardenColor } from "@/games/nurikabe/ui/board/board-colors";
import {
  BEFORE_CLEAR_ATTRIBUTE,
  PREVIOUS_GARDEN_ATTRIBUTE,
  WALLS_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { ClueDigits } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/ClueDigits";
import { IslandMark } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeCell/IslandMark";
import type { ShownGarden } from "@/games/nurikabe/ui/board/NurikabeBoard/shown-garden";
import { WIPED_OUT_STYLE } from "@/games/rule-motion";
import { cn } from "@/lib/utils";

type NurikabeGardenProps = {
  height: number;
  garden: ShownGarden;
};

/** 庭と壁と違反の赤。マスごとに塗ると隣り合うマスの間に下の色が透けるので、盤面に1枚で描く。 */
export function NurikabeGarden({
  height,
  garden: { width, cells, closedIslandCells, solved, change, beforeClear },
}: NurikabeGardenProps) {
  const seamPath = createSeamPath(width, height, () => true);

  function createCellsPath(includes: (cellIndex: number) => boolean): string {
    return cells
      .map((_, cellIndex) => {
        const { row, column } = getNurikabeCellPosition(width, cellIndex);
        return includes(cellIndex) ? `M${column} ${row}h1v1h-1z` : "";
      })
      .join("");
  }

  function isViolatingGarden(cellIndex: number): boolean {
    const view = cells[cellIndex];
    return !solved && view?.cell !== "sea" && view?.violating === true;
  }

  function renderWalls(
    views: readonly NurikabeCellView[],
    excludedCells: readonly number[] = [],
  ) {
    function isWall(cellIndex: number, violating: boolean): boolean {
      const view = views[cellIndex];
      return (
        view?.cell === "sea" &&
        (!solved && view.violating) === violating &&
        !excludedCells.includes(cellIndex)
      );
    }
    return (
      <>
        <path
          d={createCellsPath((cell) => isWall(cell, false))}
          shapeRendering="crispEdges"
          className="fill-play-own"
        />
        <path
          d={createCellsPath((cell) => isWall(cell, true))}
          className="fill-play-wrong"
        />
        {/* 赤と壁は明るさが近いので、間に明るい線を挟んで範囲を見せる。 */}
        <path
          d={createSeamPath(
            width,
            height,
            (before, after) => isWall(before, true) !== isWall(after, true),
          )}
          strokeLinecap="square"
          className={cn(playPartStyles.barrier, "stroke-play-touch")}
        />
      </>
    );
  }

  /** マスいっぱいの図を、盤の図の中のマスに置く。 */
  function renderInCell(cellIndex: number, figure: ReactNode) {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return (
      <svg key={cellIndex} x={column} y={row} width={1} height={1}>
        {figure}
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className={cn(
        "pointer-events-none absolute inset-0 size-full overflow-hidden",
        playPartStyles.boardEdge,
      )}
    >
      {solved ? null : (
        <path
          data-closed-garden=""
          d={createCellsPath((cell) => closedIslandCells.has(cell))}
          style={{ fill: closedGardenColor }}
        />
      )}
      <path
        d={createCellsPath(isViolatingGarden)}
        className="fill-play-wrong"
      />
      {solved ? null : <path d={seamPath} className={playPartStyles.rule} />}
      <path
        d={createSeamPath(
          width,
          height,
          (before, after) =>
            isViolatingGarden(before) && isViolatingGarden(after),
        )}
        className={cn(playPartStyles.rule, "stroke-play-touch/60")}
      />
      {beforeClear === null ? null : (
        <g {...{ [BEFORE_CLEAR_ATTRIBUTE]: "" }} style={WIPED_OUT_STYLE}>
          <path
            d={createCellsPath((cell) =>
              beforeClear.closedIslandCells.has(cell),
            )}
            style={{ fill: closedGardenColor }}
          />
          <path d={seamPath} className={playPartStyles.rule} />
          {cells.map(({ cell, clue }, cellIndex) => {
            if (clue !== null) {
              return renderInCell(
                cellIndex,
                <ClueDigits
                  clue={clue}
                  violating={false}
                  done={beforeClear.closedIslandCells.has(cellIndex)}
                />,
              );
            }
            return cell === "island"
              ? renderInCell(cellIndex, <IslandMark violating={false} />)
              : null;
          })}
        </g>
      )}
      {change === null ? null : (
        <g {...{ [WALLS_ATTRIBUTE]: "settled" }}>
          {renderWalls(cells, change.changedCells)}
        </g>
      )}
      <g key={`walls-${change?.id}`} {...{ [WALLS_ATTRIBUTE]: "all" }}>
        {renderWalls(cells)}
      </g>
      {change === null ? null : (
        <g
          key={`previous-${change.id}`}
          {...{ [PREVIOUS_GARDEN_ATTRIBUTE]: "" }}
          style={WIPED_OUT_STYLE}
        >
          {renderWalls(change.previousCells)}
          {change.changedCells.map((cellIndex) => {
            const previous = change.previousCells[cellIndex];
            return previous?.cell === "island" && previous.clue === null
              ? renderInCell(
                  cellIndex,
                  <IslandMark violating={previous.violating} />,
                )
              : null;
          })}
        </g>
      )}
    </svg>
  );
}

/** 隣り合う2マスの間の線のうち、`includes` に当たるもの。 */
function createSeamPath(
  width: number,
  height: number,
  includes: (before: number, after: number) => boolean,
): string {
  return Array.from({ length: width * height }, (_, cellIndex) => {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return [
      column < width - 1 && includes(cellIndex, cellIndex + 1)
        ? `M${column + 1} ${row}v1`
        : "",
      row < height - 1 && includes(cellIndex, cellIndex + width)
        ? `M${column} ${row + 1}h1`
        : "",
    ].join("");
  }).join("");
}
