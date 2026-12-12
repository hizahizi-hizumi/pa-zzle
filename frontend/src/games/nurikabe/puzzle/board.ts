/**
 * 遊ぶ人が決めるマスの状態。`sea` は塗った海、`island` は島の印、`blank` はまだ決めていないマス。
 * 数字のマスは島なので、盤面では常に `island` にする。
 */
export type NurikabeCell = "blank" | "sea" | "island";

/** 盤の大きさと数字。`clues` は行優先で、数字の無いマスは `null`。 */
export type NurikabeClueGrid = {
  width: number;
  height: number;
  clues: readonly (number | null)[];
};

/** `cells` は行優先で並べる。 */
export type NurikabeBoard = {
  width: number;
  height: number;
  cells: readonly NurikabeCell[];
};

export type NurikabeCellPosition = { row: number; column: number };

const clueRadix = 36;

/** 盤面の記法で、マスの状態を表す文字。数字のマスは数字を36進1文字で書く。 */
const cellByNotation = {
  ".": "blank",
  "#": "sea",
  "+": "island",
} as const satisfies Record<string, NurikabeCell>;

type NurikabeCellNotation = keyof typeof cellByNotation;

function isNurikabeCellNotation(value: string): value is NurikabeCellNotation {
  return Object.hasOwn(cellByNotation, value);
}

function parseClueNotation(notation: string): number | null {
  if (!/^[1-9a-z]$/.test(notation)) {
    return null;
  }
  return Number.parseInt(notation, clueRadix);
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function assertNurikabeClueGrid(grid: NurikabeClueGrid): void {
  if (!isPositiveInteger(grid.width) || !isPositiveInteger(grid.height)) {
    throw new RangeError("Nurikabe board must have a positive size");
  }
  if (grid.clues.length !== grid.width * grid.height) {
    throw new RangeError("Nurikabe clues must fill the board");
  }
  const hasInvalidClue = grid.clues.some(
    (clue) => clue !== null && !isPositiveInteger(clue),
  );
  if (hasInvalidClue) {
    throw new RangeError("Nurikabe clues must be positive integers");
  }
}

function readRowSize(rows: readonly string[]): {
  width: number;
  height: number;
} {
  const width = rows[0]?.length ?? 0;
  if (rows.some((row) => row.length !== width)) {
    throw new RangeError("Nurikabe rows must share a width");
  }
  return { width, height: rows.length };
}

/** 問題の記法。空白を `.`、数字を36進1文字（`1`〜`9`、`a`〜`z`）で書く。 */
export function parseNurikabeClueRows(
  rows: readonly string[],
): NurikabeClueGrid {
  const clues = rows.flatMap(function parseRow(row) {
    return Array.from(row, function parseCell(notation) {
      if (notation === ".") {
        return null;
      }
      const clue = parseClueNotation(notation);
      if (clue === null) {
        throw new RangeError(`Unknown Nurikabe clue notation: ${notation}`);
      }
      return clue;
    });
  });
  const grid = { ...readRowSize(rows), clues };
  assertNurikabeClueGrid(grid);
  return grid;
}

/** `parseNurikabeClueRows` の逆。数字の無いマスは `.`、数字は36進1文字で、行ごとに返す。 */
export function formatNurikabeClueRows({
  width,
  height,
  clues,
}: NurikabeClueGrid): string[] {
  return Array.from({ length: height }, (_, row) =>
    clues
      .slice(row * width, (row + 1) * width)
      .map((clue) => (clue === null ? "." : clue.toString(clueRadix)))
      .join(""),
  );
}

/**
 * 遊び方の図やテストで、途中の盤面を読みやすく書くための記法。
 * 問題の記法に、海の `#` と島の印の `+` を足す。
 */
export function parseNurikabePosition(rows: readonly string[]): {
  clueGrid: NurikabeClueGrid;
  board: NurikabeBoard;
} {
  const notations = rows.flatMap((row) => Array.from(row));
  const clues = notations.map(parseClueNotation);
  const cells = notations.map(function parseCell(notation, index) {
    if (clues[index] !== null) {
      return "island";
    }
    if (!isNurikabeCellNotation(notation)) {
      throw new RangeError(`Unknown Nurikabe cell notation: ${notation}`);
    }
    return cellByNotation[notation];
  });
  const size = readRowSize(rows);
  const clueGrid = { ...size, clues };
  assertNurikabeClueGrid(clueGrid);
  return { clueGrid, board: { ...size, cells } };
}

export function createInitialNurikabeBoard({
  width,
  height,
  clues,
}: NurikabeClueGrid): NurikabeBoard {
  return {
    width,
    height,
    cells: clues.map((clue) => (clue === null ? "blank" : "island")),
  };
}

export function getNurikabeCellPosition(
  width: number,
  cellIndex: number,
): NurikabeCellPosition {
  return { row: Math.floor(cellIndex / width), column: cellIndex % width };
}

/** 縦横に隣り合うマス。斜めはつながりとみなさない。 */
export function listNurikabeNeighbors(
  width: number,
  height: number,
  cellIndex: number,
): number[] {
  const { row, column } = getNurikabeCellPosition(width, cellIndex);
  return [
    row > 0 ? cellIndex - width : null,
    row < height - 1 ? cellIndex + width : null,
    column > 0 ? cellIndex - 1 : null,
    column < width - 1 ? cellIndex + 1 : null,
  ].filter((neighbor) => neighbor !== null);
}

/** 盤の中にある2×2のまとまりを、左上のマスで返す。 */
export function listNurikabeBlockCorners(
  width: number,
  height: number,
): number[] {
  return Array.from(
    { length: width * height },
    (_, cellIndex) => cellIndex,
  ).filter(function hasBlock(cellIndex) {
    const { row, column } = getNurikabeCellPosition(width, cellIndex);
    return row < height - 1 && column < width - 1;
  });
}

export function listNurikabeBlockCells(
  width: number,
  corner: number,
): number[] {
  return [corner, corner + 1, corner + width, corner + width + 1];
}
