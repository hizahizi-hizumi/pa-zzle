import { playPartStyles } from "@/components/play-part-styles";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import { MossGarden } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/MossGarden";
import { TiledWall } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/TiledWall";
import {
  CELL_LENGTH,
  createDiagonalGapPath,
  createGardenOutline,
  FACING_CORNER_RADIUS,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

type NurikabeGardenProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  closedIslands: readonly ClosedIsland[];
  solved: boolean;
};

/** 砂の地・苔の庭・土塀・違反の赤。隣り合うマスをまたいで1つの形になるので、マスごとではなく盤面に1枚で描く。 */
export function NurikabeGarden({
  width,
  height,
  cells,
  closedIslands,
  solved,
}: NurikabeGardenProps) {
  const viewBox = `0 0 ${width * CELL_LENGTH} ${height * CELL_LENGTH}`;

  function isWall(cellIndex: number): boolean {
    return cells[cellIndex]?.cell === "sea";
  }

  function isViolating(cellIndex: number): boolean {
    return !solved && (cells[cellIndex]?.violating ?? false);
  }

  const violatingGardenPath = createGardenOutline(
    width,
    height,
    (cellIndex) => !isWall(cellIndex) && isViolating(cellIndex),
  );
  const closedCells = new Set(
    closedIslands.flatMap(({ cells }) =>
      cells.map(({ cellIndex }) => cellIndex),
    ),
  );
  const wallGapPath = createDiagonalGapPath(
    width,
    height,
    (cellIndex) => closedCells.has(cellIndex),
    FACING_CORNER_RADIUS,
  );
  const rulePath = createRulePath(width, height);

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-hidden rounded-lg bg-play-board"
    >
      <svg aria-hidden="true" viewBox={viewBox}>
        <path d={violatingGardenPath} className={playPartStyles.wrongFace} />
        <path d={rulePath} className={playPartStyles.rule} />
      </svg>
      {closedIslands.map((island) => (
        <MossGarden
          key={island.clueCell}
          width={width}
          height={height}
          viewBox={viewBox}
          island={island}
        />
      ))}
      <svg aria-hidden="true" viewBox={viewBox}>
        <path
          d={wallGapPath}
          strokeWidth="var(--border-width-play-line)"
          vectorEffect="non-scaling-stroke"
          className="fill-(--nurikabe-wall-edge) stroke-(--nurikabe-wall-edge)"
        />
        <TiledWall
          width={width}
          height={height}
          isWall={isWall}
          isViolating={isViolating}
          rulePath={rulePath}
        />
      </svg>
    </svg>
  );
}

function createRulePath(width: number, height: number): string {
  const columns = Array.from(
    { length: width - 1 },
    (_, index) => `M${(index + 1) * CELL_LENGTH} 0V${height * CELL_LENGTH}`,
  );
  const rows = Array.from(
    { length: height - 1 },
    (_, index) => `M0 ${(index + 1) * CELL_LENGTH}H${width * CELL_LENGTH}`,
  );
  return [...columns, ...rows].join("");
}
