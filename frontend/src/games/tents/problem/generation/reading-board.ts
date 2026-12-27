import {
  type CellSet,
  countCells,
  emptyCellSet,
  toCellSet,
} from "@/games/tents/problem/generation/cell-set";
import {
  listTentsAdjacentIndices,
  listTentsSurroundingIndices,
  type TentsBoard,
  type TentsPlacements,
} from "@/games/tents/puzzle/board";

/**
 * 盤面の大きさだけで決まる、マスと行・列の並び。
 * - `lines`: 上からの行、続けて左からの列。
 * - `touches`: `touches[a * マスの数 + b]` が 1 なら、a と b のテントはくっつく（同じマスも 1）。
 */
type TentsGeometry = {
  cells: readonly CellSet[];
  adjacentCells: readonly CellSet[];
  surroundingCells: readonly CellSet[];
  touches: Uint8Array;
  lines: readonly CellSet[];
};

/** 続く1本以上の行、または続く1本以上の列。`along` は帯に沿った向き。 */
export type TentsBand = {
  along: "row" | "column";
  lineIndices: readonly number[];
  cells: CellSet;
  tentCount: number;
};

/**
 * 人の読みをたどるための盤面。集まりはすべて `CellSet`。
 * - `lineTentCounts`: `lines` と同じ並びの外の数字。
 * - `treesideCells`: 木の上下左右にある空き地。テントを張れるのはここだけ。
 */
export type TentsReadingBoard = TentsGeometry & {
  size: number;
  allCells: CellSet;
  trees: CellSet;
  treeIndices: readonly number[];
  lineTentCounts: readonly number[];
  treesideCells: CellSet;
  /** 続く行・列の本数から1を引いた番号で引く。 */
  bandsByWidth: readonly (readonly TentsBand[])[];
};

/** 決まったマス。`grass` には、木と、木の上下左右でないマスも入れる。 */
export type TentsReadingState = { tents: CellSet; grass: CellSet };

const geometryBySize = new Map<number, TentsGeometry>();

function createGeometry(size: number): TentsGeometry {
  const indices = Array.from({ length: size * size }, (_, index) => index);
  const cells = indices.map((index) => toCellSet([index]));
  const touches = new Uint8Array(indices.length ** 2);
  for (const index of indices) {
    for (const near of [index, ...listTentsSurroundingIndices(size, index)]) {
      touches[index * indices.length + near] = 1;
    }
  }
  const lineNumbers = Array.from({ length: size }, (_, line) => line);
  return {
    cells,
    adjacentCells: indices.map((index) =>
      toCellSet(listTentsAdjacentIndices(size, index)),
    ),
    surroundingCells: indices.map((index) =>
      toCellSet(listTentsSurroundingIndices(size, index)),
    ),
    touches,
    lines: [
      ...lineNumbers.map((row) =>
        toCellSet(lineNumbers.map((column) => row * size + column)),
      ),
      ...lineNumbers.map((column) =>
        toCellSet(lineNumbers.map((row) => row * size + column)),
      ),
    ],
  };
}

function getGeometry(size: number): TentsGeometry {
  const known = geometryBySize.get(size);
  if (known) {
    return known;
  }
  const geometry = createGeometry(size);
  geometryBySize.set(size, geometry);
  return geometry;
}

function createBands(
  size: number,
  lines: readonly CellSet[],
  lineTentCounts: readonly number[],
  width: number,
): TentsBand[] {
  return (["row", "column"] as const).flatMap((along, axis) =>
    Array.from({ length: size - width + 1 }, (_, start): TentsBand => {
      const lineIndices = Array.from(
        { length: width },
        (_line, offset) => axis * size + start + offset,
      );
      return {
        along,
        lineIndices,
        cells: lineIndices.reduce(
          (cells, line) => cells | (lines[line] ?? emptyCellSet),
          emptyCellSet,
        ),
        tentCount: lineIndices.reduce(
          (sum, line) => sum + (lineTentCounts[line] ?? 0),
          0,
        ),
      };
    }),
  );
}

export function createTentsReadingBoard({
  size,
  squares,
  rowTentCounts,
  columnTentCounts,
}: TentsBoard): TentsReadingBoard {
  const geometry = getGeometry(size);
  const treeIndices = squares.flatMap((square, cellIndex) =>
    square === "tree" ? [cellIndex] : [],
  );
  const trees = toCellSet(treeIndices);
  const lineTentCounts = [...rowTentCounts, ...columnTentCounts];
  return {
    ...geometry,
    size,
    allCells: (1n << BigInt(size * size)) - 1n,
    trees,
    treeIndices,
    lineTentCounts,
    treesideCells:
      treeIndices.reduce(
        (cells, tree) => cells | getCellsAt(geometry.adjacentCells, tree),
        emptyCellSet,
      ) & ~trees,
    bandsByWidth: Array.from({ length: size - 1 }, (_, index) =>
      createBands(size, geometry.lines, lineTentCounts, index + 1),
    ),
  };
}

export function getCellsAt(
  table: readonly CellSet[],
  cellIndex: number,
): CellSet {
  return table[cellIndex] ?? emptyCellSet;
}

export function createInitialReadingState({
  allCells,
  treesideCells,
}: TentsReadingBoard): TentsReadingState {
  return { tents: emptyCellSet, grass: allCells & ~treesideCells };
}

export function getUndecidedCells(
  { allCells }: TentsReadingBoard,
  { tents, grass }: TentsReadingState,
): CellSet {
  return allCells & ~tents & ~grass;
}

export function toTentCells(solution: TentsPlacements): CellSet {
  return toCellSet(
    solution.flatMap((placement, cellIndex) =>
      placement === "tent" ? [cellIndex] : [],
    ),
  );
}

/** 帯の残りの数。 */
export function countRemainingTents(
  { cells, tentCount }: TentsBand,
  tents: CellSet,
): number {
  return tentCount - countCells(cells & tents);
}
