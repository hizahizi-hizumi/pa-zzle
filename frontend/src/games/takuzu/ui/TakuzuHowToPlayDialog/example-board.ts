import { TAKUZU_BOARD_SIZE } from "@/games/takuzu/problem/problem";
import {
  getTakuzuLineCells,
  type TakuzuBoard,
  type TakuzuCell,
  type TakuzuLine,
  type TakuzuTile,
} from "@/games/takuzu/puzzle/board";
import {
  findTakuzuRuleViolations,
  hasTakuzuRuleViolation,
} from "@/games/takuzu/puzzle/rules";
import {
  getNextTakuzuCell,
  isTakuzuGivenCell,
  placeTakuzuCell,
  type TakuzuCycleDirection,
} from "@/games/takuzu/puzzle/transitions";
import type { TakuzuHowToPlayFigureBoard } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";

/**
 * 遊び方の例の盤面。本番と同じ大きさの盤面の左上に例を置き、残りを空きにして持つ。
 * 空きはどのルールにも反しないので、例の外のマスが判定を変えることはない。
 * 遷移と判定は本番の `puzzle/` の関数をそのままかけ、遊び方の中で作り直さない。
 */
export type TakuzuExampleBoard = {
  rowCount: number;
  columnCount: number;
  givens: TakuzuBoard;
  board: TakuzuBoard;
};

export type TakuzuExampleMarks = {
  runCells: readonly number[];
  violatedRows: readonly number[];
  violatedColumns: readonly number[];
  overfilledLines: readonly TakuzuLine[];
  duplicateLines: readonly TakuzuLine[];
};

export type TakuzuExampleLineTileCounts = {
  counts: Record<TakuzuTile, number>;
  overfilledTile: TakuzuTile | null;
};

export type TakuzuExampleTapResult = {
  example: TakuzuExampleBoard;
  cellIndex: number;
  cell: TakuzuCell;
  rejected: boolean;
};

function toBoardIndex(
  { columnCount }: Pick<TakuzuExampleBoard, "columnCount">,
  figureIndex: number,
): number {
  return (
    Math.floor(figureIndex / columnCount) * TAKUZU_BOARD_SIZE +
    (figureIndex % columnCount)
  );
}

export function createTakuzuExampleBoard({
  rows,
}: TakuzuHowToPlayFigureBoard): TakuzuExampleBoard {
  const cellCount = TAKUZU_BOARD_SIZE * TAKUZU_BOARD_SIZE;
  const givens: TakuzuCell[] = Array.from({ length: cellCount }, () => null);
  const cells: TakuzuCell[] = Array.from({ length: cellCount }, () => null);
  rows.forEach((marks, row) => {
    Array.from(marks).forEach((mark, column) => {
      const cellIndex = row * TAKUZU_BOARD_SIZE + column;
      const tile = mark.toLowerCase();
      if (tile !== "a" && tile !== "b") {
        return;
      }
      cells[cellIndex] = tile;
      if (mark !== tile) {
        givens[cellIndex] = tile;
      }
    });
  });
  return {
    rowCount: rows.length,
    columnCount: rows[0]?.length ?? 0,
    givens: { size: TAKUZU_BOARD_SIZE, cells: givens },
    board: { size: TAKUZU_BOARD_SIZE, cells },
  };
}

export function listTakuzuExampleCells(
  example: TakuzuExampleBoard,
): { cell: TakuzuCell; given: boolean }[] {
  return Array.from(
    { length: example.rowCount * example.columnCount },
    function toCell(_, figureIndex) {
      const cellIndex = toBoardIndex(example, figureIndex);
      return {
        cell: example.board.cells[cellIndex] ?? null,
        given: isTakuzuGivenCell(example.givens, cellIndex),
      };
    },
  );
}

export function tapTakuzuExampleCell(
  example: TakuzuExampleBoard,
  figureIndex: number,
  direction: TakuzuCycleDirection,
): TakuzuExampleTapResult {
  const cellIndex = toBoardIndex(example, figureIndex);
  const board = placeTakuzuCell(
    example.givens,
    example.board,
    cellIndex,
    getNextTakuzuCell(example.board.cells[cellIndex] ?? null, direction),
  );
  return {
    example: board === example.board ? example : { ...example, board },
    cellIndex,
    cell: board.cells[cellIndex] ?? null,
    rejected: isTakuzuGivenCell(example.givens, cellIndex),
  };
}

function isLineInExample(
  example: TakuzuExampleBoard,
  { axis, index }: TakuzuLine,
): boolean {
  return index < (axis === "row" ? example.rowCount : example.columnCount);
}

export function getTakuzuExampleMarks(
  example: TakuzuExampleBoard,
): TakuzuExampleMarks {
  const { runCellIndices, overfilledLines, duplicateLines } =
    findTakuzuRuleViolations(example.board);
  const runCellSet = new Set(runCellIndices);
  const overfilledInExample = overfilledLines.filter((line) =>
    isLineInExample(example, line),
  );
  const duplicateInExample = duplicateLines.filter((line) =>
    isLineInExample(example, line),
  );
  const violatedLines = [...overfilledInExample, ...duplicateInExample];
  function listIndices(axis: TakuzuLine["axis"]): number[] {
    return [
      ...new Set(
        violatedLines
          .filter((line) => line.axis === axis)
          .map((line) => line.index),
      ),
    ].sort((left, right) => left - right);
  }
  return {
    runCells: Array.from(
      { length: example.rowCount * example.columnCount },
      (_, figureIndex) => figureIndex,
    ).filter((figureIndex) =>
      runCellSet.has(toBoardIndex(example, figureIndex)),
    ),
    violatedRows: listIndices("row"),
    violatedColumns: listIndices("column"),
    overfilledLines: overfilledInExample,
    duplicateLines: duplicateInExample,
  };
}

function isTakuzuExampleAllowed(example: TakuzuExampleBoard): boolean {
  return !hasTakuzuRuleViolation(findTakuzuRuleViolations(example.board));
}

export function getTakuzuExampleLineTileCounts(
  example: TakuzuExampleBoard,
  line: TakuzuLine,
): TakuzuExampleLineTileCounts {
  const cells = getTakuzuLineCells(example.board, line);
  const counts = {
    a: cells.filter((cell) => cell === "a").length,
    b: cells.filter((cell) => cell === "b").length,
  };
  const overfilled = findTakuzuRuleViolations(
    example.board,
  ).overfilledLines.some(
    ({ axis, index }) => axis === line.axis && index === line.index,
  );
  // 1つの行・列で0 と 1 がどちらも半分を超えることはないので、超えたのは多い方の数字。
  return {
    counts,
    overfilledTile: overfilled ? (counts.a > counts.b ? "a" : "b") : null,
  };
}

export function listTakuzuExampleOverfilledTileCells(
  example: TakuzuExampleBoard,
): number[] {
  const cells = listTakuzuExampleCells(example);
  const overfilledCells = new Set<number>();
  for (const line of getTakuzuExampleMarks(example).overfilledLines) {
    const { overfilledTile } = getTakuzuExampleLineTileCounts(example, line);
    cells.forEach(({ cell }, figureIndex) => {
      const position =
        line.axis === "row"
          ? Math.floor(figureIndex / example.columnCount)
          : figureIndex % example.columnCount;
      if (position === line.index && cell === overfilledTile) {
        overfilledCells.add(figureIndex);
      }
    });
  }
  return [...overfilledCells].sort((left, right) => left - right);
}

export type TakuzuExampleViolation =
  | { kind: "run" }
  | { kind: "overfilled"; tile: TakuzuTile; count: number }
  | { kind: "duplicate" };

export function listTakuzuExampleViolations(
  example: TakuzuExampleBoard,
): TakuzuExampleViolation[] {
  const { runCellIndices, overfilledLines, duplicateLines } =
    findTakuzuRuleViolations(example.board);
  const violations: TakuzuExampleViolation[] = [];
  if (runCellIndices.length > 0) {
    violations.push({ kind: "run" });
  }
  const [overfilledLine] = overfilledLines;
  if (overfilledLine !== undefined) {
    const { counts, overfilledTile } = getTakuzuExampleLineTileCounts(
      example,
      overfilledLine,
    );
    if (overfilledTile !== null) {
      violations.push({
        kind: "overfilled",
        tile: overfilledTile,
        count: counts[overfilledTile],
      });
    }
  }
  if (duplicateLines.length > 0) {
    violations.push({ kind: "duplicate" });
  }
  return violations;
}

export type TakuzuExampleVerdict = "allowed" | "incomplete" | "disallowed";

export function judgeTakuzuExample(
  example: TakuzuExampleBoard,
  waitsForFilledLines: boolean,
): TakuzuExampleVerdict {
  if (!isTakuzuExampleAllowed(example)) {
    return "disallowed";
  }
  const filled = listTakuzuExampleCells(example).every(
    ({ cell }) => cell !== null,
  );
  return waitsForFilledLines && !filled ? "incomplete" : "allowed";
}

export function findTakuzuExampleHintCell(
  figure: TakuzuHowToPlayFigureBoard,
  example: TakuzuExampleBoard,
): number | null {
  const direction = figure.pressDirection ?? "forward";
  const pressedCells = figure.pressedCells ?? [];
  const initialCells = listTakuzuExampleCells(createTakuzuExampleBoard(figure));
  const currentCells = listTakuzuExampleCells(example);
  const onPath = currentCells.every(({ cell }, figureIndex) => {
    const initial = initialCells[figureIndex]?.cell ?? null;
    return (
      cell === initial ||
      (pressedCells.includes(figureIndex) &&
        cell === getNextTakuzuCell(initial, direction))
    );
  });
  if (!onPath) {
    return null;
  }
  return (
    pressedCells.find(
      (figureIndex) =>
        currentCells[figureIndex]?.cell === initialCells[figureIndex]?.cell,
    ) ?? null
  );
}

export function listTakuzuExampleDifferingColumns(
  example: TakuzuExampleBoard,
): number[] {
  const { rowCount, columnCount } = example;
  if (rowCount !== 2) {
    return [];
  }
  const cells = listTakuzuExampleCells(example);
  return Array.from({ length: columnCount }, (_, column) => column).filter(
    (column) => {
      const top = cells[column]?.cell ?? null;
      const bottom = cells[columnCount + column]?.cell ?? null;
      return top !== null && bottom !== null && top !== bottom;
    },
  );
}
