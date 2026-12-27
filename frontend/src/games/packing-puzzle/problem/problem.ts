import {
  isNonNegativeInteger,
  isRecordObject,
} from "@pa-zzle/shared/type-guards";
import {
  listPackingPuzzleOpenCells,
  type PackingPuzzleBoard,
  type PackingPuzzleState,
} from "@/games/packing-puzzle/puzzle/board";
import {
  countPackingPuzzleOrientations,
  createPackingPuzzleShape,
  getPackingPuzzleRotationKey,
  isPackingPuzzleShapeConnected,
  type PackingPuzzleCell,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import {
  isRecordedProblemIdentity,
  type RecordedProblemIdentity,
} from "@/games/recorded-problem-identity";

/** 全部のピースが重ならずに枠へ入ればクリアなので、答えの置き方は持たない。 */
export type PackingPuzzleProblem = PackingPuzzleBoard;

/** 同じ identity から別の問題ができるようになったら上げる。問題は答えの格子と始めの向きだけで決まるので、候補の生成の手順を変えるだけなら上げない。 */
export const PACKING_PUZZLE_GENERATOR_VERSION = "1";

export const PACKING_PUZZLE_MAXIMUM_FRAME_LENGTH = 8;
export const PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT = 4;
export const PACKING_PUZZLE_MAXIMUM_PIECE_CELL_COUNT = 6;

/** `initialRotations` は、答えの向きから始めの向きまで時計回りに90度回す回数。ピースの記号の順に並べる。 */
export type PackingPuzzleGenerationConditions = {
  initialRotations: readonly number[];
};

/** `seed` は答えの格子（`parsePackingPuzzleGrid` の記法）。 */
export type PackingPuzzleProblemIdentity = {
  generatorVersion: typeof PACKING_PUZZLE_GENERATOR_VERSION;
  seed: string;
  conditions: PackingPuzzleGenerationConditions;
};

export type PackingPuzzleRecordedProblemIdentity = RecordedProblemIdentity;

export type PackingPuzzleIdentifiedProblem = {
  problem: PackingPuzzleProblem;
  identity: PackingPuzzleProblemIdentity;
};

type SolvedPiece = {
  shape: PackingPuzzleShape;
  position: PackingPuzzleCell;
};

export type PackingPuzzleSolvedGrid = {
  frame: PackingPuzzleBoard["frame"];
  pieces: readonly SolvedPiece[];
};

const rowSeparator = "/";
const closedCellNotation = "#";
const firstPieceCharCode = "A".charCodeAt(0);

/** 答えの格子。`/` で行を区切り、`#` を枠の欠けと穴、`A` から続く文字をその記号のピースが占めるマスとする。 */
export function parsePackingPuzzleGrid(grid: string): PackingPuzzleSolvedGrid {
  const rows = grid.split(rowSeparator);
  const columnCount = rows[0]!.length;
  if (
    !/^[A-Z#/]+$/.test(grid) ||
    rows.some((row) => row.length !== columnCount)
  ) {
    throw new RangeError(
      "Packing puzzle grid must be a rectangle of A-Z and #",
    );
  }

  const notations = rows.flatMap((row) => Array.from(row));
  const cellsByPiece = new Map<number, PackingPuzzleCell[]>();
  notations.forEach((notation, index) => {
    if (notation === closedCellNotation) {
      return;
    }
    const pieceIndex = notation.charCodeAt(0) - firstPieceCharCode;
    const cells = cellsByPiece.get(pieceIndex) ?? [];
    cells.push({
      row: Math.floor(index / columnCount),
      column: index % columnCount,
    });
    cellsByPiece.set(pieceIndex, cells);
  });

  const pieces = Array.from({ length: cellsByPiece.size }, (_, pieceIndex) => {
    const cells = cellsByPiece.get(pieceIndex);
    if (cells === undefined) {
      throw new RangeError("Packing puzzle pieces must be lettered from A");
    }
    return {
      shape: createPackingPuzzleShape(cells),
      position: {
        row: Math.min(...cells.map(({ row }) => row)),
        column: Math.min(...cells.map(({ column }) => column)),
      },
    };
  });

  return {
    frame: {
      rowCount: rows.length,
      columnCount,
      openCells: notations.map((notation) => notation !== closedCellNotation),
    },
    pieces,
  };
}

export function assertPackingPuzzleProblem({
  frame,
  pieces,
}: PackingPuzzleProblem): void {
  if (pieces.length === 0) {
    throw new RangeError("Packing puzzle must have a piece");
  }
  const { rowCount, columnCount, openCells } = frame;
  if (
    Math.max(rowCount, columnCount) > PACKING_PUZZLE_MAXIMUM_FRAME_LENGTH ||
    openCells.length !== rowCount * columnCount
  ) {
    throw new RangeError(
      `Packing puzzle frame must fit in ${PACKING_PUZZLE_MAXIMUM_FRAME_LENGTH}×${PACKING_PUZZLE_MAXIMUM_FRAME_LENGTH}`,
    );
  }
  if (
    pieces.some(
      ({ cells }) =>
        cells.length < PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT ||
        cells.length > PACKING_PUZZLE_MAXIMUM_PIECE_CELL_COUNT,
    )
  ) {
    throw new RangeError(
      `Packing puzzle piece must have ${PACKING_PUZZLE_MINIMUM_PIECE_CELL_COUNT} to ${PACKING_PUZZLE_MAXIMUM_PIECE_CELL_COUNT} cells`,
    );
  }
  if (!pieces.every(isPackingPuzzleShapeConnected)) {
    throw new RangeError("Packing puzzle piece must be connected");
  }
  if (new Set(pieces.map(getPackingPuzzleRotationKey)).size !== pieces.length) {
    throw new RangeError("Packing puzzle pieces must have different shapes");
  }
  const pieceCellCount = pieces.reduce(
    (count, { cells }) => count + cells.length,
    0,
  );
  if (pieceCellCount !== listPackingPuzzleOpenCells(frame).length) {
    throw new RangeError("Packing puzzle pieces must fill the frame exactly");
  }
}

export function createPackingPuzzleProblem({
  seed,
  conditions: { initialRotations },
}: PackingPuzzleProblemIdentity): PackingPuzzleProblem {
  const { frame, pieces } = parsePackingPuzzleGrid(seed);
  if (
    initialRotations.length !== pieces.length ||
    initialRotations.some(
      (rotation, pieceIndex) =>
        !isNonNegativeInteger(rotation) ||
        rotation >= countPackingPuzzleOrientations(pieces[pieceIndex]!.shape),
    )
  ) {
    throw new RangeError(
      "Packing puzzle initial rotations must be an orientation of each piece",
    );
  }
  if (initialRotations.every((rotation) => rotation === 0)) {
    throw new RangeError("Packing puzzle must need a rotation to solve");
  }

  const problem = {
    frame,
    pieces: pieces.map(({ shape }, pieceIndex) =>
      rotatePackingPuzzleShape(shape, initialRotations[pieceIndex]!),
    ),
  };
  assertPackingPuzzleProblem(problem);
  return problem;
}

export function createPackingPuzzleSolution({
  seed,
  conditions: { initialRotations },
}: PackingPuzzleProblemIdentity): PackingPuzzleState {
  return parsePackingPuzzleGrid(seed).pieces.map(
    ({ shape, position }, pieceIndex) => {
      const orientationCount = countPackingPuzzleOrientations(shape);
      return {
        rotation:
          (orientationCount - initialRotations[pieceIndex]!) % orientationCount,
        position,
      };
    },
  );
}

export function isCurrentPackingPuzzleProblemIdentity(
  value: unknown,
): value is PackingPuzzleProblemIdentity {
  if (
    !isRecordObject(value) ||
    value.generatorVersion !== PACKING_PUZZLE_GENERATOR_VERSION ||
    typeof value.seed !== "string" ||
    !isRecordObject(value.conditions) ||
    !Array.isArray(value.conditions.initialRotations)
  ) {
    return false;
  }
  try {
    createPackingPuzzleProblem(value as PackingPuzzleProblemIdentity);
    return true;
  } catch {
    return false;
  }
}

export function isPackingPuzzleRecordedProblemIdentity(
  value: unknown,
): value is PackingPuzzleRecordedProblemIdentity {
  return isRecordedProblemIdentity(value, {
    generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
    isProblemIdentity: isCurrentPackingPuzzleProblemIdentity,
  });
}
