import type { PackingPuzzleAction } from "@/games/packing-puzzle/play/operation";
import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import type {
  PackingPuzzleBoard,
  PackingPuzzleFrame,
  PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  createPackingPuzzleShape,
  type PackingPuzzleCell,
  type PackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

/** `hand` は、例が見せる手。1つずつ手がかりで示す。 */
export type PackingPuzzleHowToPlayExample = {
  board: PackingPuzzleBoard;
  state: PackingPuzzleState;
  hand: readonly PackingPuzzleAction[];
};

export type PackingPuzzleHowToPlayExamplePair = readonly [
  PackingPuzzleHowToPlayExample,
  PackingPuzzleHowToPlayExample,
];

const goalIdentity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AABBB/AACCB/#CC##",
  conditions: { initialRotations: [0, 2, 1] },
};

export const goalFigure = {
  board: createPackingPuzzleProblem(goalIdentity),
  solution: createPackingPuzzleSolution(goalIdentity),
} as const;

/** `#` を丸いクッキーのマスとして読む。 */
function parseFrame(rows: readonly string[]): PackingPuzzleFrame {
  return {
    rowCount: rows.length,
    columnCount: rows[0]!.length,
    openCells: rows.flatMap((row) => [...row].map((cell) => cell !== "#")),
  };
}

function parseShape(rows: readonly string[]): PackingPuzzleShape {
  return createPackingPuzzleShape(
    rows.flatMap((text, row) =>
      [...text].flatMap((cell, column) =>
        cell === "X" ? [{ row, column }] : [],
      ),
    ),
  );
}

function createExample(
  frameRows: readonly string[],
  pieces: readonly {
    shape: readonly string[];
    position?: PackingPuzzleCell;
  }[],
  hand: readonly PackingPuzzleAction[],
): PackingPuzzleHowToPlayExample {
  return {
    board: {
      frame: parseFrame(frameRows),
      pieces: pieces.map(({ shape }) => parseShape(shape)),
    },
    state: pieces.map(({ position = null }) => ({ rotation: 0, position })),
    hand,
  };
}

function drop(
  pieceIndex: number,
  row: number,
  column: number,
): PackingPuzzleAction {
  return { type: "drop", pieceIndex, position: { row, column } };
}

const tapPiece: PackingPuzzleAction = { type: "tap", pieceIndex: 0 };

export const completionRuleExample = createExample(
  ["...#", "....", ".#.."],
  [
    { shape: ["XXX", "X..", "X.."], position: { row: 0, column: 0 } },
    { shape: ["XXX", ".XX"] },
  ],
  [drop(1, 1, 1)],
);

const placementPiece = { shape: ["XXX", "..X"] };

/** 上の行の丸いクッキー1つだけが違う。右は、3マス続く所が無いので、どの向きでもどこにも入らない。 */
export const placementRuleExamples = [
  createExample(["...", "#..", "..#"], [placementPiece], [drop(0, 0, 0)]),
  createExample([".#.", "#..", "..#"], [placementPiece], [drop(0, 0, 0)]),
] as const satisfies PackingPuzzleHowToPlayExamplePair;

/** どちらも同じピースで、すき間だけが左右逆になる。 */
const turnPiece = { shape: ["..X", "XXX"] };

export const turnRuleExamples = [
  createExample([".#", ".#", ".."], [turnPiece], [tapPiece, drop(0, 0, 0)]),
  createExample(["#.", "#.", ".."], [turnPiece], [tapPiece]),
] as const satisfies PackingPuzzleHowToPlayExamplePair;

const operationFrame = ["....", "....", "...#"];

export const turnOperationExample = createExample(
  operationFrame,
  [{ shape: ["XXX", "X.."] }],
  [tapPiece],
);

const movedShape = ["XX", "XX", "X."];

export const placeOperationExample = createExample(
  operationFrame,
  [{ shape: movedShape }],
  [drop(0, 0, 0)],
);

export const moveOperationExample = createExample(
  operationFrame,
  [{ shape: movedShape, position: { row: 0, column: 0 } }],
  [drop(0, 0, 2)],
);

export const returnOperationExample = createExample(
  operationFrame,
  [{ shape: ["XXX", "X.."], position: { row: 1, column: 0 } }],
  [tapPiece, tapPiece],
);
