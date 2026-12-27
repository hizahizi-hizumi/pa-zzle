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
  /** 完成したときに、囲み終えた庭の面を消して背景の色へ戻す段。`cells` と同じ並び。完成していなければ `null`。 */
  gardenWaveSteps: readonly (number | null)[] | null;
};

/** 庭と壁と違反の赤。マスごとに塗ると隣り合うマスの間に下の色が透けるので、盤面に1枚で描く。 */
export function NurikabeGarden({
  width,
  height,
  cells,
  closedIslandCells,
  gardenWaveSteps,
}: NurikabeGardenProps) {
  const solved = gardenWaveSteps !== null;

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
      {solved ? (
        [...new Set(gardenWaveSteps)].map((step) =>
          step === null ? null : (
            <path
              key={step}
              data-clear-garden-step={step}
              d={createCellsPath((cell) => gardenWaveSteps[cell] === step)}
              className="opacity-0"
              style={{ fill: closedGardenColor }}
            />
          ),
        )
      ) : (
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
      <path
        d={createSeamPath(width, height, () => true)}
        className={playPartStyles.rule}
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
        d={createCellsPath((cell) => isWall(cell) && !isViolating(cell))}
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
