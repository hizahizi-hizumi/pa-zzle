/** 数字のある黒いマス。`neighbors` は上下左右に接する白いマスの番号。 */
export type LightUpReadingClue = {
  neighbors: readonly number[];
  count: number;
};

/**
 * 読みと解探索のための盤面。白いマスに行優先で 0 から番号を振る。
 * - `sights`: 各白いマスから見える白いマス（自分を含む）の番号を小さい順に並べたもの。そこに電球を置くと照らされる範囲。
 * - `clues`: 数字のある黒いマスを行優先で並べたもの。
 *
 * 調査の盤面は長方形も含むので、行の文字列（`parseLightUpBoard` と同じ記法）から作る。
 */
export type LightUpReadingBoard = {
  height: number;
  width: number;
  cellCount: number;
  cellRows: readonly number[];
  cellColumns: readonly number[];
  sights: readonly (readonly number[])[];
  clues: readonly LightUpReadingClue[];
  blackCount: number;
};

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function createLightUpReadingBoard(
  rows: readonly string[],
): LightUpReadingBoard {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  function isWhite(row: number, column: number): boolean {
    return (
      row >= 0 &&
      row < height &&
      column >= 0 &&
      column < width &&
      rows[row]?.[column] === "."
    );
  }

  const cellIndexByPosition = new Map<number, number>();
  const cellRows: number[] = [];
  const cellColumns: number[] = [];
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      if (isWhite(row, column)) {
        cellIndexByPosition.set(row * width + column, cellRows.length);
        cellRows.push(row);
        cellColumns.push(column);
      }
    }
  }
  function indexAt(row: number, column: number): number | undefined {
    return cellIndexByPosition.get(row * width + column);
  }

  const sights = cellRows.map((cellRow, cellIndex) => {
    const cellColumn = cellColumns[cellIndex] ?? 0;
    const sight = [cellIndex];
    for (const [rowStep, columnStep] of directions) {
      let row = cellRow + rowStep;
      let column = cellColumn + columnStep;
      while (isWhite(row, column)) {
        sight.push(indexAt(row, column) ?? cellIndex);
        row += rowStep;
        column += columnStep;
      }
    }
    return sight.sort((left, right) => left - right);
  });

  const clues: LightUpReadingClue[] = [];
  let blackCount = 0;
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const notation = rows[row]?.[column] ?? ".";
      if (notation === ".") {
        continue;
      }
      blackCount += 1;
      if (notation === "#") {
        continue;
      }
      const neighbors = directions.flatMap(([rowStep, columnStep]) => {
        const neighbor = isWhite(row + rowStep, column + columnStep)
          ? indexAt(row + rowStep, column + columnStep)
          : undefined;
        return neighbor === undefined ? [] : [neighbor];
      });
      clues.push({ neighbors, count: Number(notation) });
    }
  }

  return {
    height,
    width,
    cellCount: cellRows.length,
    cellRows,
    cellColumns,
    sights,
    clues,
    blackCount,
  };
}
