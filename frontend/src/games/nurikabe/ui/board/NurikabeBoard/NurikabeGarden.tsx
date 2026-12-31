import { useState } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { getNurikabeCellPosition } from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { closedGardenColor } from "@/games/nurikabe/ui/board/board-colors";
import { cn } from "@/lib/utils";

type NurikabeGardenProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  closedIslandCells: ReadonlySet<number>;
  solved: boolean;
};

/** 完成する直前に、囲み終えた面を見せていたマス。最後に囲んだ庭の面を、完成と同時に出してすぐ消すことを避ける。 */
function useClosedCellsBeforeSolved(
  closedIslandCells: ReadonlySet<number>,
  solved: boolean,
): ReadonlySet<number> {
  const closedKey = solved ? null : [...closedIslandCells].join(" ");
  const [shownKey, setShownKey] = useState(closedKey ?? "");
  if (closedKey !== null && closedKey !== shownKey) {
    setShownKey(closedKey);
  }
  return new Set(shownKey === "" ? [] : shownKey.split(" ").map(Number));
}

/** 庭と壁と違反の赤。マスごとに塗ると隣り合うマスの間に下の色が透けるので、盤面に1枚で描く。 */
export function NurikabeGarden({
  width,
  height,
  cells,
  closedIslandCells,
  solved,
}: NurikabeGardenProps) {
  const closedCellsBeforeSolved = useClosedCellsBeforeSolved(
    closedIslandCells,
    solved,
  );

  function createCellsPath(includes: (cellIndex: number) => boolean): string {
    return cells
      .map((_, cellIndex) => {
        const { row, column } = getNurikabeCellPosition(width, cellIndex);
        return includes(cellIndex) ? `M${column} ${row}h1v1h-1z` : "";
      })
      .join("");
  }

  function isWall(cellIndex: number): boolean {
    return cells[cellIndex]?.cell === "sea";
  }

  function isViolating(cellIndex: number): boolean {
    return !solved && cells[cellIndex]?.violating === true;
  }

  function isViolatingWall(cellIndex: number): boolean {
    return isWall(cellIndex) && isViolating(cellIndex);
  }

  function isViolatingGarden(cellIndex: number): boolean {
    return !isWall(cellIndex) && isViolating(cellIndex);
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
      <path
        data-closed-garden=""
        data-clear="vanish"
        d={createCellsPath((cell) =>
          (solved ? closedCellsBeforeSolved : closedIslandCells).has(cell),
        )}
        className={solved ? "opacity-0" : undefined}
        style={{ fill: closedGardenColor }}
      />
      <path
        d={createCellsPath(isViolatingGarden)}
        className="fill-play-wrong"
      />
      <path
        data-clear="vanish"
        d={createSeamPath(width, height, () => true)}
        className={cn(playPartStyles.rule, solved && "opacity-0")}
      />
      <path
        d={createSeamPath(
          width,
          height,
          (before, after) =>
            isViolatingGarden(before) && isViolatingGarden(after),
        )}
        className={cn(playPartStyles.rule, "stroke-play-touch/60")}
      />
      <path
        d={createCellsPath(isWall)}
        shapeRendering="crispEdges"
        className="fill-play-own"
      />
      <path d={createCellsPath(isViolatingWall)} className="fill-play-wrong" />
      {/* 赤と壁は明るさが近いので、間に明るい線を挟んで範囲を見せる。 */}
      <path
        d={createSeamPath(
          width,
          height,
          (before, after) => isViolatingWall(before) !== isViolatingWall(after),
        )}
        strokeLinecap="square"
        className={cn(playPartStyles.barrier, "stroke-play-touch")}
      />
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
