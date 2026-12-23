import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import {
  createPackingPuzzleShape,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AABB#/AAABB/C##DD/CCCDD",
  conditions: { initialRotations: [1, 1, 2, 0] },
};

export const figureBoard = createPackingPuzzleProblem(identity);

export const filledFigureState = createPackingPuzzleSolution(identity);

const unplacedPieceIndex = 1;

export const unfinishedFigureState: PackingPuzzleState = filledFigureState.map(
  (piece, pieceIndex) =>
    pieceIndex === unplacedPieceIndex ? { ...piece, position: null } : piece,
);

export const emptyFigureState: PackingPuzzleState = filledFigureState.map(
  (piece) => ({ ...piece, position: null }),
);

/** 裏返すと、どう回しても元の形に重ならない形。 */
export const figurePieceShape = createPackingPuzzleShape([
  { row: 0, column: 0 },
  { row: 1, column: 0 },
  { row: 2, column: 0 },
  { row: 2, column: 1 },
]);

export const turnedFigurePieceShape = rotatePackingPuzzleShape(
  figurePieceShape,
  1,
);

function flipShape({
  columnCount,
  cells,
}: PackingPuzzleShape): PackingPuzzleShape {
  return createPackingPuzzleShape(
    cells.map(({ row, column }) => ({
      row,
      column: columnCount - 1 - column,
    })),
  );
}

export const flippedFigurePieceShape = flipShape(figurePieceShape);
