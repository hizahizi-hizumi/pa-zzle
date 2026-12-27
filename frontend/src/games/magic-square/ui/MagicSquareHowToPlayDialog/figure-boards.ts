import type { HowToPlayExampleArrangement } from "@/components/HowToPlayExamplePanel";
import {
  getMagicSquareLineCellIndices,
  listMagicSquareLines,
  type MagicSquareBoard,
} from "@/games/magic-square/puzzle/board";
import { magicSquareExampleSquares } from "@/games/magic-square/puzzle/example-squares";
import {
  getMagicSquareSessionCorrectionCount,
  inputMagicSquareSessionValue,
  type MagicSquareSession,
  selectMagicSquareSessionCell,
} from "@/games/magic-square/session/session";
import type { MagicSquareBoardRegion } from "@/games/magic-square/ui/board/board-layout";
import {
  createMagicSquareExampleSession,
  getMagicSquareExampleCellIndex,
  MAGIC_SQUARE_EXAMPLE_SIZE,
  type MagicSquareHowToPlayBoard,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import type { MagicSquareExamplePress } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-hint";

export type MagicSquareExampleControl = "undo" | "memo";

export type MagicSquareHowToPlayExample = {
  boards: readonly MagicSquareHowToPlayBoard[];
  arrangement: HowToPlayExampleArrangement;
  controls: readonly MagicSquareExampleControl[];
  hints: readonly MagicSquareExamplePress[];
};

export type MagicSquareHowToPlayFlowFigure = {
  region: MagicSquareBoardRegion;
  frames: readonly MagicSquareSession[];
  steps: readonly string[];
  correctionCount: number;
};

const firstRow: MagicSquareBoardRegion = {
  row: 0,
  column: 0,
  rowCount: 1,
  columnCount: MAGIC_SQUARE_EXAMPLE_SIZE,
};

const wholeBoard: MagicSquareBoardRegion = {
  row: 0,
  column: 0,
  rowCount: MAGIC_SQUARE_EXAMPLE_SIZE,
  columnCount: MAGIC_SQUARE_EXAMPLE_SIZE,
};

const emptyRows = [". . . .", ". . . .", ". . . ."] as const;

function onFirstRow(row: string, memos?: MagicSquareHowToPlayBoard["memos"]) {
  return {
    region: firstRow,
    rows: [row, ...emptyRows],
    ...(memos && { memos }),
  } satisfies MagicSquareHowToPlayBoard;
}

function cellAt(
  board: number,
  at: readonly [number, number],
): MagicSquareExamplePress {
  return { kind: "cell", board, cellIndex: getMagicSquareExampleCellIndex(at) };
}

function value(entered: number, board = 0): MagicSquareExamplePress {
  return { kind: "value", board, value: entered };
}

export const lineRuleExample: MagicSquareHowToPlayExample = {
  boards: [onFirstRow("+14 +4 +5 +11"), onFirstRow("+14 +4 . +16")],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [0, 3]), value(12)],
};

export const usedValueRuleExample: MagicSquareHowToPlayExample = {
  boards: [onFirstRow("14 +4 +5 .")],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [0, 3]), value(11), cellAt(0, [0, 1])],
};

export const givenRuleExample: MagicSquareHowToPlayExample = {
  boards: [onFirstRow("14 4 +5 .")],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [0, 0]), value(6), cellAt(0, [0, 2]), value(6)],
};

export const placeOperationExample: MagicSquareHowToPlayExample = {
  boards: [
    {
      region: wholeBoard,
      rows: ["14 +4 +5 11", "9 . 7 16", "8 +13 . 1", "+3 15 +10 +6"],
    },
  ],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [1, 1]), value(2)],
};

export const replaceOperationExample: MagicSquareHowToPlayExample = {
  boards: [onFirstRow("+14 +4 . +9")],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [0, 3]), value(11), value(11)],
};

export const memoOperationExample: MagicSquareHowToPlayExample = {
  boards: [onFirstRow("+14 +4 . .")],
  arrangement: "stacked",
  controls: ["memo", "undo"],
  hints: [
    cellAt(0, [0, 2]),
    { kind: "memo" },
    value(5),
    value(5),
    { kind: "memo" },
  ],
};

export const memoClearedOperationExample: MagicSquareHowToPlayExample = {
  boards: [
    onFirstRow("+14 +4 . .", [
      { at: [0, 2], values: [5, 11] },
      { at: [0, 3], values: [5, 11] },
    ]),
  ],
  arrangement: "stacked",
  controls: [],
  hints: [cellAt(0, [0, 2]), value(5), value(5)],
};

const goalAnswer = magicSquareExampleSquares[4];
const goalGivenCells = new Set([0, 3, 4, 6, 7, 8, 11, 13]);

export const goalBoard = {
  givens: {
    size: MAGIC_SQUARE_EXAMPLE_SIZE,
    cells: goalAnswer.map((cell, cellIndex) =>
      goalGivenCells.has(cellIndex) ? cell : null,
    ),
  } satisfies MagicSquareBoard,
  answer: {
    size: MAGIC_SQUARE_EXAMPLE_SIZE,
    cells: [...goalAnswer],
  } satisfies MagicSquareBoard,
};

export function listMagicSquareReadingOrder(
  givens: MagicSquareBoard,
): number[] {
  const filled = new Set(
    givens.cells.flatMap((cell, cellIndex) =>
      cell === null ? [] : [cellIndex],
    ),
  );
  const lines = listMagicSquareLines(givens.size).map((line) =>
    getMagicSquareLineCellIndices(givens.size, line),
  );
  const order: number[] = [];
  for (;;) {
    const line = lines.find(
      (cellIndices) =>
        cellIndices.filter((cellIndex) => !filled.has(cellIndex)).length === 1,
    );
    const next = line?.find((cellIndex) => !filled.has(cellIndex));
    if (next === undefined) {
      return order;
    }
    filled.add(next);
    order.push(next);
  }
}

const flowRegion: MagicSquareBoardRegion = {
  row: 0,
  column: 1,
  rowCount: MAGIC_SQUARE_EXAMPLE_SIZE,
  columnCount: 1,
};

export const flowCellIndex = getMagicSquareExampleCellIndex([
  MAGIC_SQUARE_EXAMPLE_SIZE - 1,
  1,
]);

const flowStart = selectMagicSquareSessionCell(
  createMagicSquareExampleSession({
    region: flowRegion,
    rows: [". +4 . .", ". +14 . .", ". . . .", ". . . ."],
  }),
  flowCellIndex,
);

function place(session: MagicSquareSession, value: number) {
  return inputMagicSquareSessionValue(session, "value", value, 0).session;
}

function createFlow(
  first: number,
  second: number,
): MagicSquareHowToPlayFlowFigure {
  const placed = place(flowStart, first);
  const replaced = place(placed, second);
  return {
    region: flowRegion,
    frames: [flowStart, placed, replaced],
    steps: [`${first}を/置く`, `${second}を/置く`],
    correctionCount: getMagicSquareSessionCorrectionCount(replaced),
  };
}

export const correctionCountFlows = {
  changed: createFlow(16, 11),
  unchanged: createFlow(9, 11),
} as const satisfies Record<string, MagicSquareHowToPlayFlowFigure>;

export const _private = { onFirstRow, wholeBoard };
