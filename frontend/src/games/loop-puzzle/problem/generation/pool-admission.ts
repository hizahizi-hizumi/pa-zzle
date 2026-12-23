import type { LoopPuzzleReadingMarks } from "@/games/loop-puzzle/problem/generation/basic-reading";
import { LINE } from "@/games/loop-puzzle/problem/generation/basic-reading";
import { getLoopPuzzleReadingGrid } from "@/games/loop-puzzle/problem/generation/reading-board";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleGrid } from "@/games/loop-puzzle/puzzle/grid";

/**
 * 問題集に採る盤面の決まり。値は、極端な盤面を並べて見て決めた暫定値。
 * - `maximumMargin`: 盤の端から輪までに空いてよい列（段）の数。これより空くと、その分だけ盤が狭い問題に見える。
 * - `maximumZeroGroupSize`: 縦・横・斜めにつながる 0 の数の上限。これより多いと、× を付けるだけの場所が広い。
 * - `minimumLoopDifference`: 同じ広さの問題との、輪が囲むマスの違いの割合。これ以下では、クリアしたときの絵が同じに見える。
 */
export const loopPuzzleAdmissionLimits = {
  maximumMargin: 1,
  maximumZeroGroupSize: 4,
  minimumLoopDifference: 0.1,
} as const;

/** 囲むマスを、マスの番号の順の真偽で返す。 */
export function readLoopPuzzleEnclosedCells(
  grid: LoopPuzzleGrid,
  solution: LoopPuzzleReadingMarks,
): boolean[] {
  const { units, cellCount } = getLoopPuzzleReadingGrid(grid);
  const enclosed: boolean[] = [];
  for (let cell = 0; cell < cellCount; cell += 1) {
    const leftEdge = units[cell]![3]!;
    const leftEnclosed =
      cell % grid.columns === 0 ? false : enclosed[cell - 1]!;
    enclosed.push(leftEnclosed !== (solution[leftEdge] === LINE));
  }
  return enclosed;
}

/** 盤の4つの端から輪までに空いた列（段）の数の最大。 */
export function measureLoopPuzzleMargin(
  { columns, rows }: LoopPuzzleGrid,
  enclosed: readonly boolean[],
): number {
  const cells = enclosed.flatMap((isEnclosed, cell) =>
    isEnclosed ? [cell] : [],
  );
  const enclosedRows = cells.map((cell) => Math.floor(cell / columns));
  const enclosedColumns = cells.map((cell) => cell % columns);
  return Math.max(
    Math.min(...enclosedRows),
    rows - 1 - Math.max(...enclosedRows),
    Math.min(...enclosedColumns),
    columns - 1 - Math.max(...enclosedColumns),
  );
}

/** 縦・横・斜めにつながった 0 の、いちばん大きい固まりのマスの数。 */
export function measureLoopPuzzleZeroGroup({
  columns,
  clues,
}: LoopPuzzleBoard): number {
  const remaining = new Set(
    clues.flatMap((clue, cell) => (clue === 0 ? [cell] : [])),
  );
  let largest = 0;
  for (const start of remaining) {
    remaining.delete(start);
    const waiting = [start];
    let size = 0;
    for (let cell = waiting.pop(); cell !== undefined; cell = waiting.pop()) {
      size += 1;
      for (const other of remaining) {
        const rowGap = Math.floor(other / columns) - Math.floor(cell / columns);
        const columnGap = (other % columns) - (cell % columns);
        if (Math.abs(rowGap) <= 1 && Math.abs(columnGap) <= 1) {
          remaining.delete(other);
          waiting.push(other);
        }
      }
    }
    largest = Math.max(largest, size);
  }
  return largest;
}

/** 左右・上下の反転と180度回転で重ねたうちの、囲むマスの違いの数の最小。盤が縦長なので、90度の回転は比べない。 */
export function countLoopPuzzleLoopDifference(
  { columns, rows }: LoopPuzzleGrid,
  enclosed: readonly boolean[],
  otherEnclosed: readonly boolean[],
): number {
  const differences = [false, true].flatMap((flipsRows) =>
    [false, true].map(
      (flipsColumns) =>
        enclosed.filter(function differs(isEnclosed, cell) {
          const row = Math.floor(cell / columns);
          const column = cell % columns;
          const otherRow = flipsRows ? rows - 1 - row : row;
          const otherColumn = flipsColumns ? columns - 1 - column : column;
          return otherEnclosed[otherRow * columns + otherColumn] !== isEnclosed;
        }).length,
    ),
  );
  return Math.min(...differences);
}

export function areLoopPuzzleLoopsSimilar(
  grid: LoopPuzzleGrid,
  enclosed: readonly boolean[],
  otherEnclosed: readonly boolean[],
): boolean {
  return (
    countLoopPuzzleLoopDifference(grid, enclosed, otherEnclosed) <=
    loopPuzzleAdmissionLimits.minimumLoopDifference * enclosed.length
  );
}

export type LoopPuzzleAdmissionRejection =
  | "wide-margin"
  | "zero-group"
  | "similar-loop";

/** `admittedLoops` は、既に採った同じ広さの問題の、囲むマス。採ってよければ `null`。 */
export function findLoopPuzzleAdmissionRejection(
  board: LoopPuzzleBoard,
  enclosed: readonly boolean[],
  admittedLoops: readonly (readonly boolean[])[],
): LoopPuzzleAdmissionRejection | null {
  const { maximumMargin, maximumZeroGroupSize } = loopPuzzleAdmissionLimits;
  if (measureLoopPuzzleMargin(board, enclosed) > maximumMargin) {
    return "wide-margin";
  }
  if (measureLoopPuzzleZeroGroup(board) > maximumZeroGroupSize) {
    return "zero-group";
  }
  return admittedLoops.some((other) =>
    areLoopPuzzleLoopsSimilar(board, enclosed, other),
  )
    ? "similar-loop"
    : null;
}
