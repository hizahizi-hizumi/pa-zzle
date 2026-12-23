import type {
  FleetPuzzleBoard,
  FleetPuzzleLine,
  FleetPuzzleMark,
  FleetPuzzleMarks,
} from "@/games/fleet-puzzle/puzzle/board";
import { getFleetPuzzleClueState } from "@/games/fleet-puzzle/puzzle/rules";

/**
 * 盤面の反応を操作ごとに流すため、`id` は操作ごとに増やす。`cellIndices` は、その操作で変わったマス。
 * `line-rejected` は、船の数が合っていない数字を押したこと。盤面は変わらない。
 */
export type FleetPuzzleOperation = { id: number } & (
  | {
      type: "ship-placed" | "water-placed" | "emptied";
      cellIndices: readonly number[];
    }
  | {
      type: "line-filled";
      line: FleetPuzzleLine;
      cellIndices: readonly number[];
    }
  | { type: "line-rejected"; line: FleetPuzzleLine }
);

type FleetPuzzlePaintOperation = Extract<
  FleetPuzzleOperation,
  { type: "ship-placed" | "water-placed" | "emptied" }
>;

const operationTypeByMark = {
  ship: "ship-placed",
  water: "water-placed",
} as const satisfies Record<
  Exclude<FleetPuzzleMark, null>,
  FleetPuzzlePaintOperation["type"]
>;

function listChangedCells(
  before: FleetPuzzleMarks,
  after: FleetPuzzleMarks,
): number[] {
  return after.flatMap((mark, cellIndex) =>
    mark === before[cellIndex] ? [] : [cellIndex],
  );
}

/** 1回の操作で変わったマスは、どれも同じ状態になる。 */
function createPaintOperation(
  id: number,
  marks: FleetPuzzleMarks,
  cellIndices: readonly number[],
): FleetPuzzlePaintOperation | null {
  const [firstCellIndex] = cellIndices;
  if (firstCellIndex === undefined) {
    return null;
  }
  const mark = marks[firstCellIndex] ?? null;
  return {
    id,
    type: mark === null ? "emptied" : operationTypeByMark[mark],
    cellIndices,
  };
}

/**
 * なぞりが新しく塗ったマスを知らせる。`start` はなぞる前、`before` は指が今のマスへ動く前の盤面。
 * なぞりを縮めて元へ戻ったマスは、塗る操作ではないので知らせない。
 */
export function createFleetPuzzleStrokeOperation(
  id: number,
  {
    start,
    before,
    after,
  }: Record<"start" | "before" | "after", FleetPuzzleMarks>,
): FleetPuzzleOperation | null {
  const paintedCells = new Set(listChangedCells(start, after));
  return createPaintOperation(
    id,
    after,
    listChangedCells(before, after).filter((cellIndex) =>
      paintedCells.has(cellIndex),
    ),
  );
}

/** 数字は合っていても、海にする空白が残っていなければ知らせない。 */
export function createFleetPuzzleLineOperation(
  id: number,
  board: FleetPuzzleBoard,
  {
    line,
    before,
    after,
  }: {
    line: FleetPuzzleLine;
    before: FleetPuzzleMarks;
    after: FleetPuzzleMarks;
  },
): FleetPuzzleOperation | null {
  if (getFleetPuzzleClueState(board, before, line) !== "exact") {
    return { id, type: "line-rejected", line };
  }
  const cellIndices = listChangedCells(before, after);
  return cellIndices.length === 0
    ? null
    : { id, type: "line-filled", line, cellIndices };
}
