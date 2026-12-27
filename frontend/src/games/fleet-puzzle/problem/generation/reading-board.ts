import {
  type CellSet,
  countCommonCells,
  noCells,
  toCellChunks,
  toCellSet,
} from "@/games/fleet-puzzle/problem/generation/cell-set";
import type {
  FleetPuzzleBoard,
  FleetPuzzleGiven,
  FleetPuzzleShipShape,
} from "@/games/fleet-puzzle/puzzle/board";

/** 1隻を置ける場所。 */
export type FleetPuzzleShipSlot = {
  length: number;
  /** 船の左端か上端から並べたマス。 */
  cellIndices: readonly number[];
  cells: CellSet;
  /** 斜めも含めた、船のまわりのマス。 */
  surroundings: CellSet;
  horizontal: boolean;
  /** 船が沿う行か列。`FleetPuzzleGeometry` の `lines` の番号。 */
  lineIndex: number;
};

/** 盤面の大きさだけで決まるもの。 */
export type FleetPuzzleGeometry = {
  size: number;
  allCells: CellSet;
  leftEdge: CellSet;
  rightEdge: CellSet;
  /** 上から順の行、続けて左から順の列。 */
  lines: readonly CellSet[];
  lineChunks: readonly (readonly number[])[];
  slotsByLength: ReadonlyMap<number, readonly FleetPuzzleShipSlot[]>;
};

/** 読むモデルが見る盤面。 */
export type FleetPuzzleReadingBoard = {
  geometry: FleetPuzzleGeometry;
  /** `FleetPuzzleGeometry` の `lines` と同じ並びの外の数字。 */
  lineClues: readonly number[];
  /** 船の長さごとの隻数。長い順に並ぶ。 */
  shipCounts: ReadonlyMap<number, number>;
  longestShipLength: number;
  shipCellCount: number;
  givens: ReadonlyMap<number, FleetPuzzleGiven>;
};

const LONGEST_SLOT_LENGTH = 5;

function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}

function createSlot(
  size: number,
  length: number,
  row: number,
  column: number,
  horizontal: boolean,
): FleetPuzzleShipSlot {
  const positions = range(length).map((offset) =>
    horizontal
      ? ([row, column + offset] as const)
      : ([row + offset, column] as const),
  );
  const cellIndices = positions.map(
    ([cellRow, cellColumn]) => cellRow * size + cellColumn,
  );
  const around = new Set(
    positions.flatMap(([cellRow, cellColumn]) =>
      [-1, 0, 1].flatMap((rowOffset) =>
        [-1, 0, 1]
          .map(
            (columnOffset) =>
              [cellRow + rowOffset, cellColumn + columnOffset] as const,
          )
          .filter(([nextRow, nextColumn]) =>
            [nextRow, nextColumn].every((value) => value >= 0 && value < size),
          )
          .map(([nextRow, nextColumn]) => nextRow * size + nextColumn),
      ),
    ),
  );
  const cells = toCellSet(cellIndices);
  return {
    length,
    cellIndices,
    cells,
    surroundings: toCellSet(around) & ~cells,
    horizontal,
    lineIndex: horizontal ? row : size + column,
  };
}

function createSlots(size: number, length: number): FleetPuzzleShipSlot[] {
  return range(size * size).flatMap(function createSlotsFrom(cellIndex) {
    const row = Math.floor(cellIndex / size);
    const column = cellIndex % size;
    return [
      ...(column + length <= size
        ? [createSlot(size, length, row, column, true)]
        : []),
      ...(length > 1 && row + length <= size
        ? [createSlot(size, length, row, column, false)]
        : []),
    ];
  });
}

function createGeometry(size: number): FleetPuzzleGeometry {
  const rows = range(size).map((row) =>
    toCellSet(range(size).map((column) => row * size + column)),
  );
  const columns = range(size).map((column) =>
    toCellSet(range(size).map((row) => row * size + column)),
  );
  const lines = [...rows, ...columns];
  return {
    size,
    allCells: toCellSet(range(size * size)),
    leftEdge: columns[0] ?? noCells,
    rightEdge: columns.at(-1) ?? noCells,
    lines,
    lineChunks: lines.map(toCellChunks),
    slotsByLength: new Map(
      range(Math.min(size, LONGEST_SLOT_LENGTH)).map((index) => [
        index + 1,
        createSlots(size, index + 1),
      ]),
    ),
  };
}

const geometryBySize = new Map<number, FleetPuzzleGeometry>();

export function getFleetPuzzleGeometry(size: number): FleetPuzzleGeometry {
  const known = geometryBySize.get(size);
  if (known) {
    return known;
  }
  const geometry = createGeometry(size);
  geometryBySize.set(size, geometry);
  return geometry;
}

/** `lines` の行・列ごとの、`cells` にあるマスの数。 */
export function countCellsByLine(
  { lineChunks }: FleetPuzzleGeometry,
  cells: CellSet,
): number[] {
  const chunks = toCellChunks(cells);
  return lineChunks.map((line) => countCommonCells(line, chunks));
}

export function listSlotsOfLength(
  { slotsByLength }: FleetPuzzleGeometry,
  length: number,
): readonly FleetPuzzleShipSlot[] {
  const slots = slotsByLength.get(length);
  if (!slots) {
    throw new RangeError(`Unsupported Fleet Puzzle ship length: ${length}`);
  }
  return slots;
}

function shiftRight(
  { rightEdge }: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return (cells & ~rightEdge) << 1n;
}

function shiftLeft({ leftEdge }: FleetPuzzleGeometry, cells: CellSet): CellSet {
  return (cells & ~leftEdge) >> 1n;
}

function shiftDown(
  { size, allCells }: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return (cells << BigInt(size)) & allCells;
}

function shiftUp({ size }: FleetPuzzleGeometry, cells: CellSet): CellSet {
  return cells >> BigInt(size);
}

export function getHorizontalNeighbors(
  geometry: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return shiftRight(geometry, cells) | shiftLeft(geometry, cells);
}

export function getVerticalNeighbors(
  geometry: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return shiftDown(geometry, cells) | shiftUp(geometry, cells);
}

export function getDiagonalNeighbors(
  geometry: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return getVerticalNeighbors(
    geometry,
    getHorizontalNeighbors(geometry, cells),
  );
}

export function getSideNeighbors(
  geometry: FleetPuzzleGeometry,
  cells: CellSet,
): CellSet {
  return (
    getHorizontalNeighbors(geometry, cells) |
    getVerticalNeighbors(geometry, cells)
  );
}

/** 船の端のマスから、船が続く側の隣のマス。 */
export function getContinuingNeighbor(
  geometry: FleetPuzzleGeometry,
  cell: CellSet,
  shape: Exclude<FleetPuzzleShipShape, "middle" | "single">,
): CellSet {
  switch (shape) {
    case "left":
      return shiftRight(geometry, cell);
    case "right":
      return shiftLeft(geometry, cell);
    case "top":
      return shiftDown(geometry, cell);
    case "bottom":
      return shiftUp(geometry, cell);
  }
}

/** その場所に置いた船の、`position` 番目のマスの形。 */
export function getSlotShape(
  { length, horizontal }: FleetPuzzleShipSlot,
  position: number,
): FleetPuzzleShipShape {
  if (length === 1) {
    return "single";
  }
  if (position === 0) {
    return horizontal ? "left" : "top";
  }
  if (position === length - 1) {
    return horizontal ? "right" : "bottom";
  }
  return "middle";
}

export function createFleetPuzzleReadingBoard({
  size,
  fleet,
  rowClues,
  columnClues,
  givens,
}: FleetPuzzleBoard): FleetPuzzleReadingBoard {
  const shipCounts = new Map<number, number>();
  for (const length of fleet) {
    shipCounts.set(length, (shipCounts.get(length) ?? 0) + 1);
  }
  return {
    geometry: getFleetPuzzleGeometry(size),
    lineClues: [...rowClues, ...columnClues],
    shipCounts,
    longestShipLength: Math.max(...fleet),
    shipCellCount: fleet.reduce((total, length) => total + length, 0),
    givens: new Map(
      givens.flatMap((given, cellIndex) =>
        given === null ? [] : [[cellIndex, given] as const],
      ),
    ),
  };
}
