export type FleetPuzzleShipShape =
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "middle"
  | "single";

export type FleetPuzzleGiven = FleetPuzzleShipShape | "water";

/**
 * - `fleet`: 隠れている船の長さ。長い順に並べる。
 * - `givens`: 最初から見えているマス。行優先で並べ、見えていないマスは `null`。
 */
export type FleetPuzzleBoard = {
  size: number;
  fleet: readonly number[];
  rowClues: readonly number[];
  columnClues: readonly number[];
  givens: readonly (FleetPuzzleGiven | null)[];
};

export type FleetPuzzleMark = "ship" | "water" | null;

export type FleetPuzzlePlacedMark = Exclude<FleetPuzzleMark, null>;

export const INITIAL_FLEET_PUZZLE_SELECTED_MARK: FleetPuzzlePlacedMark = "ship";

/** `FleetPuzzleBoard` の `givens` と同じ並び。最初から見えているマスの船と海も含む。 */
export type FleetPuzzleMarks = readonly FleetPuzzleMark[];

export function hasSameFleetPuzzleMarks(
  left: FleetPuzzleMarks,
  right: FleetPuzzleMarks,
): boolean {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((mark, cellIndex) => mark === right[cellIndex]))
  );
}

export type FleetPuzzleLine = { axis: "row" | "column"; index: number };

export type FleetPuzzleDirection = "left" | "right" | "up" | "down";

const givenByNotation = {
  ".": null,
  L: "left",
  R: "right",
  T: "top",
  B: "bottom",
  M: "middle",
  O: "single",
  "~": "water",
} as const satisfies Record<string, FleetPuzzleGiven | null>;

type FleetPuzzleGivenNotation = keyof typeof givenByNotation;

const notationByGiven = Object.fromEntries(
  Object.entries(givenByNotation).map(([notation, given]) => [given, notation]),
) as Record<string, FleetPuzzleGivenNotation>;

const fieldSeparator = "|";

function isGivenNotation(value: string): value is FleetPuzzleGivenNotation {
  return Object.hasOwn(givenByNotation, value);
}

function parseDigits(value: string): number[] {
  if (!/^\d+$/.test(value)) {
    throw new RangeError(`Fleet Puzzle numbers must be digits: ${value}`);
  }
  return Array.from(value, Number);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function assertFleetPuzzleBoard(board: FleetPuzzleBoard): void {
  const { size, fleet, rowClues, columnClues, givens } = board;
  if (
    size < 1 ||
    rowClues.length !== size ||
    columnClues.length !== size ||
    givens.length !== size * size
  ) {
    throw new RangeError("Fleet Puzzle board must be a square of its size");
  }

  const descending = fleet.every(
    (length, index) => length >= 1 && length <= (fleet[index - 1] ?? size),
  );
  if (!descending) {
    throw new RangeError(
      "Fleet Puzzle fleet must fit in the board from the longest ship",
    );
  }

  const shipCellCount = sum(fleet);
  if (sum(rowClues) !== shipCellCount || sum(columnClues) !== shipCellCount) {
    throw new RangeError(
      "Fleet Puzzle clues must add up to the cells of the fleet",
    );
  }
}

/**
 * `大きさ|船|行の数字|列の数字|見えているマス` の記法を読む（例: `2x2|2|20|11|L...`）。
 * 見えているマスは左上から右へ並べ、`L` 左端・`R` 右端・`T` 上端・`B` 下端・`M` 途中・`O` 1マスの船・`~` 海・`.` 見えていない。
 */
export function parseFleetPuzzleBoard(notation: string): FleetPuzzleBoard {
  const [
    sizeNotation = "",
    fleetNotation = "",
    rowNotation = "",
    columnNotation = "",
    givenNotation = "",
  ] = notation.split(fieldSeparator);
  const [height, width] = sizeNotation.split("x");
  if (height !== width) {
    throw new RangeError("Fleet Puzzle board must be square");
  }

  const board = {
    size: Number(height),
    fleet: parseDigits(fleetNotation),
    rowClues: parseDigits(rowNotation),
    columnClues: parseDigits(columnNotation),
    givens: Array.from(givenNotation, function parseGiven(value) {
      if (!isGivenNotation(value)) {
        throw new RangeError(`Unknown Fleet Puzzle cell notation: ${value}`);
      }
      return givenByNotation[value];
    }),
  };
  assertFleetPuzzleBoard(board);
  return board;
}

export function formatFleetPuzzleBoard(board: FleetPuzzleBoard): string {
  return [
    `${board.size}x${board.size}`,
    board.fleet.join(""),
    board.rowClues.join(""),
    board.columnClues.join(""),
    board.givens.map((given) => notationByGiven[String(given)]).join(""),
  ].join(fieldSeparator);
}

export function createInitialFleetPuzzleMarks(
  board: FleetPuzzleBoard,
): FleetPuzzleMarks {
  return board.givens.map(function revealGiven(given) {
    if (given === null) {
      return null;
    }
    return given === "water" ? "water" : "ship";
  });
}

/** 海を塗らずに解いた盤面を、塗り終えた盤面として読むため、空白を海にする。 */
export function fillFleetPuzzleBlanks(
  marks: FleetPuzzleMarks,
): FleetPuzzleMarks {
  return marks.map((mark) => mark ?? "water");
}

export function listFleetPuzzleLines(size: number): FleetPuzzleLine[] {
  return (["row", "column"] as const).flatMap((axis) =>
    Array.from({ length: size }, (_, index) => ({ axis, index })),
  );
}

export function listFleetPuzzleLineCells(
  size: number,
  { axis, index }: FleetPuzzleLine,
): number[] {
  return Array.from({ length: size }, (_, position) =>
    axis === "row" ? index * size + position : position * size + index,
  );
}

export function getFleetPuzzleLineClue(
  board: FleetPuzzleBoard,
  { axis, index }: FleetPuzzleLine,
): number {
  const clue = (axis === "row" ? board.rowClues : board.columnClues)[index];
  if (clue === undefined) {
    throw new RangeError(`Fleet Puzzle board has no ${axis} ${index}`);
  }
  return clue;
}

function getCellAt(size: number, row: number, column: number): number | null {
  const inside = row >= 0 && row < size && column >= 0 && column < size;
  return inside ? row * size + column : null;
}

const offsetByDirection = {
  left: [0, -1],
  right: [0, 1],
  up: [-1, 0],
  down: [1, 0],
} as const satisfies Record<FleetPuzzleDirection, readonly [number, number]>;

/** 盤の外へ出る向きは `null` を返す。 */
export function getFleetPuzzleNeighborCell(
  size: number,
  cellIndex: number,
  direction: FleetPuzzleDirection,
): number | null {
  const [rowOffset, columnOffset] = offsetByDirection[direction];
  return getCellAt(
    size,
    Math.floor(cellIndex / size) + rowOffset,
    (cellIndex % size) + columnOffset,
  );
}

export function listFleetPuzzleDiagonalCells(
  size: number,
  cellIndex: number,
): number[] {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;
  return [-1, 1]
    .flatMap((rowOffset) =>
      [-1, 1].map((columnOffset) =>
        getCellAt(size, row + rowOffset, column + columnOffset),
      ),
    )
    .filter((diagonalIndex) => diagonalIndex !== null);
}
