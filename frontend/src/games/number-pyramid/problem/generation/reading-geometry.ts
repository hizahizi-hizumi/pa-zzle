import {
  countNumberPyramidCells,
  getNumberPyramidCellIndex,
  getNumberPyramidRowRange,
  listNumberPyramidCellPositions,
  listNumberPyramidSums,
  type NumberPyramidSum,
} from "@/games/number-pyramid/puzzle/board";

/** 1つの数を、何段か下のマスの合計に直したときの、マスと足される回数。 */
export type OpenedSum = {
  /** 直した先の段。 */
  row: number;
  cells: readonly { cellIndex: number; weight: number }[];
};

export type ReadingGeometry = {
  baseSize: number;
  cellCount: number;
  rows: readonly number[];
  sums: readonly NumberPyramidSum[];
  /** マスごとに、1段下・2段下の順で、いちばん下の段まで。 */
  openedSums: readonly (readonly OpenedSum[])[];
  /** 段ごとの範囲だけから決まる、始めの候補。 */
  initialCandidates: readonly (readonly number[])[];
};

function openSum(
  baseSize: number,
  cell: { row: number; column: number },
  depth: number,
): OpenedSum {
  const row = cell.row - depth;
  let weight = 1;
  const cells = Array.from({ length: depth + 1 }, (_, offset) => {
    const opened = {
      cellIndex: getNumberPyramidCellIndex(baseSize, {
        row,
        column: cell.column + offset,
      }),
      weight,
    };
    weight = (weight * (depth - offset)) / (offset + 1);
    return opened;
  });
  return { row, cells };
}

function createReadingGeometry(baseSize: number): ReadingGeometry {
  const positions = listNumberPyramidCellPositions(baseSize);
  return {
    baseSize,
    cellCount: countNumberPyramidCells(baseSize),
    rows: positions.map(({ row }) => row),
    sums: listNumberPyramidSums(baseSize),
    openedSums: positions.map((position) =>
      Array.from({ length: position.row }, (_, index) =>
        openSum(baseSize, position, index + 1),
      ),
    ),
    initialCandidates: positions.map(({ row }) => {
      const { minimum, maximum } = getNumberPyramidRowRange(row);
      return Array.from(
        { length: maximum - minimum + 1 },
        (_, index) => minimum + index,
      );
    }),
  };
}

const geometries = new Map<number, ReadingGeometry>();

/** 1つの問題を分類するたびに何十回も読むので、大きさごとに1度だけ作る。 */
export function getReadingGeometry(baseSize: number): ReadingGeometry {
  const existing = geometries.get(baseSize);
  if (existing) {
    return existing;
  }
  const geometry = createReadingGeometry(baseSize);
  geometries.set(baseSize, geometry);
  return geometry;
}
