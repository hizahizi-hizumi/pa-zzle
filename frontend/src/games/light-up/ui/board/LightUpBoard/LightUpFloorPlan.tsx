import { getLightUpCellPosition } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

type LightUpFloorPlanProps = {
  size: number;
  cells: readonly LightUpCellView[];
};

const CELL = 100;
const SEAM_INSET = 14;

function describeWallLines(
  size: number,
  cells: readonly LightUpCellView[],
): { outline: string; seams: string } {
  function isWall(row: number, column: number): boolean {
    return cells[row * size + column]?.square.kind === "black";
  }
  const outline: string[] = [];
  const seams: string[] = [];
  cells.forEach((_, cellIndex) => {
    const { row, column } = getLightUpCellPosition(size, cellIndex);
    const wall = isWall(row, column);
    const right = (column + 1) * CELL;
    const bottom = (row + 1) * CELL;
    if (column + 1 < size) {
      const nextWall = isWall(row, column + 1);
      if (wall && nextWall) {
        seams.push(
          `M${right} ${row * CELL + SEAM_INSET}V${bottom - SEAM_INSET}`,
        );
      } else if (wall !== nextWall) {
        outline.push(`M${right} ${row * CELL}V${bottom}`);
      }
    }
    if (row + 1 < size) {
      const nextWall = isWall(row + 1, column);
      if (wall && nextWall) {
        seams.push(
          `M${column * CELL + SEAM_INSET} ${bottom}H${right - SEAM_INSET}`,
        );
      } else if (wall !== nextWall) {
        outline.push(`M${column * CELL} ${bottom}H${right}`);
      }
    }
  });
  return { outline: outline.join(""), seams: seams.join("") };
}

/** つながった壁の角で線が欠けないよう、マスごとの枠ではなく盤面全体の1枚の線で描く。 */
export function LightUpFloorPlan({ size, cells }: LightUpFloorPlanProps) {
  const { outline, seams } = describeWallLines(size, cells);
  const extent = size * CELL;
  return (
    <svg
      viewBox={`0 0 ${extent} ${extent}`}
      aria-hidden="true"
      fill="none"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <path
        d={seams}
        strokeWidth={2.5}
        className="stroke-(--blueprint-wall-seam)"
      />
      <path
        d={outline}
        strokeWidth={6}
        strokeLinecap="square"
        className="stroke-(--blueprint-line)"
      />
      <rect
        x={3}
        y={3}
        width={extent - 6}
        height={extent - 6}
        strokeWidth={6}
        className="stroke-(--blueprint-line)"
      />
    </svg>
  );
}
