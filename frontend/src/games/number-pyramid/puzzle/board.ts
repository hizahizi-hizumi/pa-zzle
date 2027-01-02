export const NUMBER_PYRAMID_BASE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export type NumberPyramidCell = number | null;

/** マスの番号は、いちばん下の段の左から右、次に1つ上の段の左から右へ数える。 */
export type NumberPyramidBoard = {
  baseSize: number;
  cells: readonly NumberPyramidCell[];
};

/** `row` はいちばん下の段を 0 として上へ数える。 */
export type NumberPyramidCellPosition = { row: number; column: number };

/** 上のマスと、すぐ下の2マス。 */
export type NumberPyramidSum = {
  totalCellIndex: number;
  addendCellIndices: readonly [left: number, right: number];
};

export type NumberPyramidRowRange = { minimum: number; maximum: number };

export function countNumberPyramidCells(baseSize: number): number {
  return (baseSize * (baseSize + 1)) / 2;
}

export function isNumberPyramidCellIndex(
  baseSize: number,
  cellIndex: number,
): boolean {
  return (
    Number.isInteger(cellIndex) &&
    cellIndex >= 0 &&
    cellIndex < countNumberPyramidCells(baseSize)
  );
}

export function listNumberPyramidCellPositions(
  baseSize: number,
): NumberPyramidCellPosition[] {
  return Array.from({ length: baseSize }, (_, row) =>
    Array.from({ length: baseSize - row }, (_, column) => ({ row, column })),
  ).flat();
}

export function getNumberPyramidCellPosition(
  baseSize: number,
  cellIndex: number,
): NumberPyramidCellPosition {
  const position = listNumberPyramidCellPositions(baseSize)[cellIndex];
  if (position === undefined) {
    throw new RangeError(`Number pyramid has no cell ${cellIndex}`);
  }
  return position;
}

export function getNumberPyramidCellIndex(
  baseSize: number,
  { row, column }: NumberPyramidCellPosition,
): number {
  return (
    countNumberPyramidCells(baseSize) -
    countNumberPyramidCells(baseSize - row) +
    column
  );
}

/** 下の段から順に返す。 */
export function listNumberPyramidSums(baseSize: number): NumberPyramidSum[] {
  return listNumberPyramidCellPositions(baseSize)
    .filter(({ row }) => row > 0)
    .map(({ row, column }) => {
      const left = getNumberPyramidCellIndex(baseSize, {
        row: row - 1,
        column,
      });
      return {
        totalCellIndex: getNumberPyramidCellIndex(baseSize, { row, column }),
        addendCellIndices: [left, left + 1],
      };
    });
}

/** 上の段のマスは、真下の下の段のマスを、パスカルの三角形の回数ずつ足した数になる。 */
function listBaseCellWeights(row: number): number[] {
  let weights = [1];
  for (let index = 0; index < row; index += 1) {
    weights = [...weights, 0].map(
      (weight, position) => weight + (weights[position - 1] ?? 0),
    );
  }
  return weights;
}

/** 下の段に 1〜9 を重ねずに入れたとき、その段のマスに入りうる最小と最大の数。 */
export function getNumberPyramidRowRange(row: number): NumberPyramidRowRange {
  const weights = listBaseCellWeights(row).sort((left, right) => right - left);
  if (weights.length > NUMBER_PYRAMID_BASE_VALUES.length) {
    throw new RangeError(`Number pyramid cannot have a row ${row}`);
  }
  function sumWithValues(values: readonly number[]): number {
    return weights.reduce(
      (sum, weight, index) => sum + weight * (values[index] ?? 0),
      0,
    );
  }
  return {
    minimum: sumWithValues(NUMBER_PYRAMID_BASE_VALUES),
    maximum: sumWithValues([...NUMBER_PYRAMID_BASE_VALUES].reverse()),
  };
}

/** 上の段から順に、1段を1つの文字列で受ける。空きは `.` で書く。 */
export function parseNumberPyramidBoard(
  rows: readonly string[],
): NumberPyramidBoard {
  const baseSize = rows.length;
  const cells = [...rows].reverse().flatMap(function parseRow(row, index) {
    const notations = row.trim().split(/\s+/);
    if (notations.length !== baseSize - index) {
      throw new RangeError("Number pyramid rows must narrow by one cell");
    }
    return notations.map(function parseCell(notation): NumberPyramidCell {
      if (notation === ".") {
        return null;
      }
      if (!/^[1-9][0-9]*$/.test(notation)) {
        throw new RangeError(
          `Unknown number pyramid cell notation: ${notation}`,
        );
      }
      return Number(notation);
    });
  });
  return { baseSize, cells };
}
