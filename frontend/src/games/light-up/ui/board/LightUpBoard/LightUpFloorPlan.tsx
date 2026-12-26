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
  function isFloor(row: number, column: number): boolean {
    return cells[row * size + column]?.square.kind === "white";
  }
  const lines = { grid: "", outline: "" };
  /** 盤面の外は床ではない。どちらも床でない所の線は、壁のマスの区切りと盤の外枠になる。 */
  function addLine(beforeFloor: boolean, afterFloor: boolean, path: string) {
    lines[beforeFloor === afterFloor ? "grid" : "outline"] += path;
  }
  for (let line = 0; line <= size; line += 1) {
    for (let index = 0; index < size; index += 1) {
      const start = index * CELL;
      const position = line * CELL;
      addLine(
        line > 0 && isFloor(index, line - 1),
        line < size && isFloor(index, line),
        `M${position} ${start}v${CELL}`,
      );
      addLine(
        line > 0 && isFloor(line - 1, index),
        line < size && isFloor(line, index),
        `M${start} ${position}h${CELL}`,
      );
    }
  }
  return lines;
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
        className="stroke-(--blueprint-wall-line) stroke-(length:--light-up-wall-line-width) in-data-completed:stroke-(--blueprint-completed-wall-line)"
      />
    </svg>
  );
}
