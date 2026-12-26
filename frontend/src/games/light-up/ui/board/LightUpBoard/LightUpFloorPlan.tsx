import { getLightUpCellPosition } from "@/games/light-up/puzzle/board";
import type { LightUpCellView } from "@/games/light-up/session/session";

type LightUpFloorPlanProps = {
  size: number;
  cells: readonly LightUpCellView[];
};

const CELL = 100;

function describeFloorLines(
  size: number,
  cells: readonly LightUpCellView[],
): { grid: string; outline: string } {
  /** 盤面の外は床ではない。 */
  function isFloor(row: number, column: number): boolean {
    return (
      column >= 0 &&
      column < size &&
      cells[row * size + column]?.square.kind === "white"
    );
  }
  const grid: string[] = [];
  const outline: string[] = [];
  cells.forEach((_, cellIndex) => {
    const { row, column } = getLightUpCellPosition(size, cellIndex);
    if (!isFloor(row, column)) {
      return;
    }
    const left = column * CELL;
    const top = row * CELL;
    const right = left + CELL;
    const bottom = top + CELL;
    (isFloor(row, column + 1) ? grid : outline).push(
      `M${right} ${top}V${bottom}`,
    );
    (isFloor(row + 1, column) ? grid : outline).push(
      `M${left} ${bottom}H${right}`,
    );
    if (!isFloor(row, column - 1)) {
      outline.push(`M${left} ${top}V${bottom}`);
    }
    if (!isFloor(row - 1, column)) {
      outline.push(`M${left} ${top}H${right}`);
    }
  });
  return { grid: grid.join(""), outline: outline.join("") };
}

/** つながった壁の角で線が欠けないよう、マスごとの枠ではなく盤面全体の1枚の線で描く。 */
export function LightUpFloorPlan({ size, cells }: LightUpFloorPlanProps) {
  const { grid, outline } = describeFloorLines(size, cells);
  const extent = size * CELL;
  return (
    <svg
      viewBox={`0 0 ${extent} ${extent}`}
      aria-hidden="true"
      fill="none"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path
        d={grid}
        vectorEffect="non-scaling-stroke"
        className="stroke-play-rule stroke-(length:--border-width-play-rule)"
      />
      <path
        d={outline}
        strokeLinecap="square"
        data-clear-part="wall"
        className="stroke-(--blueprint-wall-line) stroke-(length:--light-up-wall-line-width) in-data-completed:stroke-(--blueprint-online-lamp)"
      />
    </svg>
  );
}
