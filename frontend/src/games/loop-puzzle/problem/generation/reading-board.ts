import {
  type LoopPuzzleBoard,
  parseLoopPuzzleBoard,
} from "@/games/loop-puzzle/puzzle/board";
import {
  countLoopPuzzleDots,
  countLoopPuzzleEdges,
  getLoopPuzzleDotAt,
  getLoopPuzzleEdgeDots,
  type LoopPuzzleGrid,
  listLoopPuzzleCellEdges,
  listLoopPuzzleDotEdges,
} from "@/games/loop-puzzle/puzzle/grid";

/**
 * マスの角。左上・右上・右下・左下の順に並べる。
 * - `outerEdges`: 角の点に集まる辺のうち、マスの辺ではないもの。
 * - `diagonalCell` / `diagonalCorner`: 斜め隣のマスと、そのマスから見たこの角。盤の外なら `diagonalCell` は -1。
 */
export type LoopPuzzleReadingCorner = {
  outerEdges: readonly number[];
  diagonalCell: number;
  diagonalCorner: number;
};

/**
 * 読むモデルのための盤面。まとまり（`units`）は、マスをマスの番号の順に、続けて点を点の番号の順に並べ、それぞれの辺を持つ。
 * `outsideCell` は、盤の外をまとめて1つのマスとみなした番号。`neighborsByCell` は、それも含めた、マスごとの隣のマスと間の辺。
 */
export type LoopPuzzleReadingGrid = LoopPuzzleGrid & {
  edgeCount: number;
  cellCount: number;
  units: readonly (readonly number[])[];
  unitsByEdge: readonly (readonly number[])[];
  dotsByEdge: readonly (readonly [number, number])[];
  edgesByDot: readonly (readonly number[])[];
  sidesByEdge: readonly (readonly [number, number])[];
  outsideCell: number;
  neighborsByCell: readonly (readonly { cell: number; edge: number }[])[];
  cornersByCell: readonly (readonly LoopPuzzleReadingCorner[])[];
};

/** `clues` は、数字の無いマスを -1 にする。 */
export type LoopPuzzleReadingBoard = {
  grid: LoopPuzzleReadingGrid;
  clues: Int8Array;
};

const cornerOffsets = [
  { row: 0, column: 0 },
  { row: 0, column: 1 },
  { row: 1, column: 1 },
  { row: 1, column: 0 },
] as const;

function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}

function createReadingGrid(grid: LoopPuzzleGrid): LoopPuzzleReadingGrid {
  const { columns, rows } = grid;
  const edgeCount = countLoopPuzzleEdges(grid);
  const cellCount = columns * rows;
  const edgesByCell = range(cellCount).map((cell) =>
    listLoopPuzzleCellEdges(grid, cell),
  );
  const edgesByDot = range(countLoopPuzzleDots(grid)).map((dot) =>
    listLoopPuzzleDotEdges(grid, dot),
  );
  const units = [...edgesByCell, ...edgesByDot];
  const unitsByEdge = range(edgeCount).map((): number[] => []);
  units.forEach((edges, unit) => {
    for (const edge of edges) {
      unitsByEdge[edge]!.push(unit);
    }
  });

  function createCorners(cell: number): LoopPuzzleReadingCorner[] {
    const row = Math.floor(cell / columns);
    const column = cell % columns;
    return cornerOffsets.map(function createCorner(offset, corner) {
      const dot = getLoopPuzzleDotAt(grid, {
        row: row + offset.row,
        column: column + offset.column,
      });
      const diagonalRow = row + offset.row * 2 - 1;
      const diagonalColumn = column + offset.column * 2 - 1;
      const inside =
        diagonalRow >= 0 &&
        diagonalRow < rows &&
        diagonalColumn >= 0 &&
        diagonalColumn < columns;
      return {
        outerEdges: (edgesByDot[dot ?? -1] ?? []).filter(
          (edge) => !edgesByCell[cell]!.includes(edge),
        ),
        diagonalCell: inside ? diagonalRow * columns + diagonalColumn : -1,
        diagonalCorner: (corner + 2) % cornerOffsets.length,
      };
    });
  }

  const sidesByEdge = unitsByEdge.map((edgeUnits) => {
    const [first = cellCount, second = cellCount] = edgeUnits.filter(
      (unit) => unit < cellCount,
    );
    return [first, second] as const;
  });
  const neighborsByCell = range(cellCount + 1).map(
    (): { cell: number; edge: number }[] => [],
  );
  sidesByEdge.forEach(([first, second], edge) => {
    neighborsByCell[first]!.push({ cell: second, edge });
    neighborsByCell[second]!.push({ cell: first, edge });
  });

  return {
    columns,
    rows,
    edgeCount,
    cellCount,
    units,
    unitsByEdge,
    dotsByEdge: range(edgeCount).map((edge) =>
      getLoopPuzzleEdgeDots(grid, edge),
    ),
    edgesByDot,
    sidesByEdge,
    outsideCell: cellCount,
    neighborsByCell,
    cornersByCell: range(cellCount).map(createCorners),
  };
}

const gridsBySize = new Map<string, LoopPuzzleReadingGrid>();

/** 数字を1つずつ外して確かめるたびに作り直さないよう、広さごとに1つだけ作る。 */
export function getLoopPuzzleReadingGrid(
  grid: LoopPuzzleGrid,
): LoopPuzzleReadingGrid {
  const key = `${grid.columns}x${grid.rows}`;
  const known = gridsBySize.get(key);
  if (known) {
    return known;
  }
  const created = createReadingGrid(grid);
  gridsBySize.set(key, created);
  return created;
}

export function createLoopPuzzleReadingBoard(
  board: LoopPuzzleBoard,
): LoopPuzzleReadingBoard {
  return {
    grid: getLoopPuzzleReadingGrid(board),
    clues: Int8Array.from(board.clues, (clue) => clue ?? -1),
  };
}

export function parseLoopPuzzleReadingBoard(
  rows: readonly string[],
): LoopPuzzleReadingBoard {
  return createLoopPuzzleReadingBoard(parseLoopPuzzleBoard(rows));
}
