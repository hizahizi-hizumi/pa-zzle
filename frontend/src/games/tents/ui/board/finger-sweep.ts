import type { TentsBoardPoint } from "@/games/tents/ui/board/board-geometry";

/** 隣のマスへこれだけ入るまでは、指の揺れとしてタップのまま扱う。マスの一辺を1とする。 */
const CELL_SWITCH_INSET = 0.15;

/** 外の数字の列と行の番号。 */
const NUMBER_LINE = -1;

type SweepAxis = "row" | "column";

/** `row`・`column` は触れ始めたマス。`end` は、向きが決まった後に指がある、その向きの番号。 */
export type FingerPress = {
  row: number;
  column: number;
  axis: SweepAxis | null;
  end: number;
};

function findLine(size: number, value: number): number {
  return Math.min(size - 1, Math.max(NUMBER_LINE, Math.floor(value)));
}

export function startFingerPress(
  size: number,
  { x, y }: TentsBoardPoint,
): FingerPress {
  return {
    row: findLine(size, y),
    column: findLine(size, x),
    axis: null,
    end: 0,
  };
}

/** 指が `line` のマスの外へ出た長さ。 */
function measureOvershoot(line: number, value: number): number {
  return Math.max(line - value, value - (line + 1), 0);
}

function followLine(size: number, line: number, value: number): number {
  return measureOvershoot(line, value) >= CELL_SWITCH_INSET
    ? findLine(size, value)
    : line;
}

/** 最初に隣のマスへ入った向きの行か列に固定し、その向きの指の位置だけを追う。 */
export function moveFingerPress(
  size: number,
  press: FingerPress,
  { x, y }: TentsBoardPoint,
): FingerPress {
  const overshootX = measureOvershoot(press.column, x);
  const overshootY = measureOvershoot(press.row, y);
  if (
    press.axis === null &&
    Math.max(overshootX, overshootY) < CELL_SWITCH_INSET
  ) {
    return press;
  }

  const axis = press.axis ?? (overshootX >= overshootY ? "row" : "column");
  const start = axis === "row" ? press.column : press.row;
  const line = press.axis === null ? start : press.end;
  const end = followLine(size, line, axis === "row" ? x : y);
  return press.axis === axis && press.end === end
    ? press
    : { ...press, axis, end };
}

/** 触れ始めたマスから今の指の位置までのマス。まだ向きが決まらないタップでは空。 */
export function listSweptCells(
  size: number,
  { row, column, axis, end }: FingerPress,
): number[] {
  if (axis === null) {
    return [];
  }
  const fixedLine = axis === "row" ? row : column;
  const start = axis === "row" ? column : row;
  if (fixedLine === NUMBER_LINE) {
    return [];
  }
  const step = end >= start ? 1 : -1;
  return Array.from(
    { length: Math.abs(end - start) + 1 },
    (_, order) => start + order * step,
  )
    .filter((line) => line !== NUMBER_LINE)
    .map((line) =>
      axis === "row" ? fixedLine * size + line : line * size + fixedLine,
    );
}

export function findTappedCell(
  size: number,
  { row, column, axis }: FingerPress,
): number | null {
  return axis !== null || row === NUMBER_LINE || column === NUMBER_LINE
    ? null
    : row * size + column;
}
