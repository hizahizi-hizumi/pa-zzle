import type { MagicSquareLine } from "@/games/magic-square/puzzle/board";

type MagicSquareFigureMeasure = {
  cell: number;
  heading: number;
  /** 右と左の帯の幅。右の帯の外側は、合計を置かずに空ける。 */
  sideBand: number;
  /** 合計を置く帯の幅。盤の面との間も含む。 */
  sumBand: number;
  /** 盤の面と、合計の面や斜めの印との間。 */
  sumGap: number;
  cellFont: number;
  sumFont: number;
  memoFont: number;
  /** 盤の角から、斜めの合計の中央までの横の間。 */
  diagonalSum: number;
  /** 盤の角から、斜めの印の先までの間。 */
  diagonalMarkEnd: number;
};

export type MagicSquareFigureRatios = Record<
  Exclude<keyof MagicSquareFigureMeasure, "cell">,
  number
>;

const FRAME_WIDTH = 345;

function toRatios({
  cell,
  ...measures
}: MagicSquareFigureMeasure): MagicSquareFigureRatios {
  return Object.fromEntries(
    Object.entries(measures).map(([part, length]) => [part, length / cell]),
  ) as MagicSquareFigureRatios;
}

function getSideBand(size: number, cell: number): number {
  return (FRAME_WIDTH - size * cell) / 2;
}

// 合計の桁数とマスの数が違うので、盤面の大きさごとに、全体の幅を `FRAME_WIDTH` としたときの長さで決める。
const smallFigureRatios = toRatios({
  cell: 64,
  heading: 30,
  sideBand: getSideBand(4, 64),
  sumBand: 44.5,
  sumGap: 4,
  cellFont: 33,
  sumFont: 18,
  memoFont: 17,
  diagonalSum: 27,
  diagonalMarkEnd: 13,
});
const figureRatiosBySize: Readonly<Record<number, MagicSquareFigureRatios>> = {
  4: smallFigureRatios,
  5: toRatios({
    cell: 52,
    heading: 30,
    sideBand: getSideBand(5, 52),
    sumBand: 42,
    sumGap: 4,
    cellFont: 26,
    sumFont: 16.5,
    memoFont: 14.5,
    diagonalSum: 25,
    diagonalMarkEnd: 12,
  }),
  6: toRatios({
    cell: 41,
    heading: 30,
    sideBand: getSideBand(6, 41),
    sumBand: 40,
    sumGap: 4,
    cellFont: 21,
    sumFont: 15,
    memoFont: 12.5,
    diagonalSum: 23,
    diagonalMarkEnd: 11,
  }),
};

export function getMagicSquareFigureRatios(
  size: number,
): MagicSquareFigureRatios {
  return figureRatiosBySize[size] ?? smallFigureRatios;
}

export const MAGIC_SQUARE_CELL_SIZE_PROPERTY = "--magic-square-cell";

export function scaleByMagicSquareCell(ratio: number): string {
  return `calc(var(${MAGIC_SQUARE_CELL_SIZE_PROPERTY}) * ${ratio})`;
}

export type MagicSquareBoardRegion = {
  row: number;
  column: number;
  rowCount: number;
  columnCount: number;
};

export function getMagicSquareWholeRegion(
  size: number,
): MagicSquareBoardRegion {
  return { row: 0, column: 0, rowCount: size, columnCount: size };
}

export function getMagicSquareRegionBands(
  size: number,
  region: MagicSquareBoardRegion,
): { heading: boolean; left: boolean; right: boolean; bottom: boolean } {
  const bottom = region.row + region.rowCount === size;
  return {
    heading: region.column === 0,
    // 左の帯に置くのは、下の角の斜めの合計だけになる。
    left: bottom && region.column === 0,
    right: region.column + region.columnCount === size,
    bottom,
  };
}

export function getMagicSquareFrameUnits(
  size: number,
  region: MagicSquareBoardRegion = getMagicSquareWholeRegion(size),
): {
  columns: number;
  rows: number;
} {
  const bands = getMagicSquareRegionBands(size, region);
  const { heading, sideBand, sumBand } = getMagicSquareFigureRatios(size);
  return {
    columns:
      region.columnCount +
      sideBand * (Number(bands.left) + Number(bands.right)),
    rows:
      (bands.heading ? heading : 0) +
      region.rowCount +
      (bands.bottom ? sumBand : 0),
  };
}

export type MagicSquareGridArea = { row: number; column: number };

function getFirstCellArea(
  size: number,
  region: MagicSquareBoardRegion,
): MagicSquareGridArea {
  const { heading, left } = getMagicSquareRegionBands(size, region);
  return { row: heading ? 2 : 1, column: left ? 2 : 1 };
}

export function getMagicSquareFaceArea(
  size: number,
  region: MagicSquareBoardRegion,
): { row: string; column: string } {
  const first = getFirstCellArea(size, region);
  return {
    row: `${first.row} / span ${region.rowCount}`,
    column: `${first.column} / span ${region.columnCount}`,
  };
}

export function getMagicSquareLineSumArea(
  size: number,
  line: MagicSquareLine,
  region: MagicSquareBoardRegion = getMagicSquareWholeRegion(size),
): MagicSquareGridArea {
  const first = getFirstCellArea(size, region);
  const rightBandColumn = first.column + region.columnCount;
  const bottomBandRow = first.row + region.rowCount;
  switch (line.kind) {
    case "row":
      return {
        row: line.index - region.row + first.row,
        column: rightBandColumn,
      };
    case "column":
      return {
        row: bottomBandRow,
        column: line.index - region.column + first.column,
      };
    case "diagonal":
      return line.from === "top-left"
        ? { row: bottomBandRow, column: rightBandColumn }
        : { row: bottomBandRow, column: 1 };
  }
}

export function isMagicSquareLineSumInRegion(
  size: number,
  line: MagicSquareLine,
  region: MagicSquareBoardRegion,
): boolean {
  const bands = getMagicSquareRegionBands(size, region);
  switch (line.kind) {
    case "row":
      return (
        bands.right &&
        line.index >= region.row &&
        line.index < region.row + region.rowCount
      );
    case "column":
      return (
        bands.bottom &&
        line.index >= region.column &&
        line.index < region.column + region.columnCount
      );
    case "diagonal":
      return (
        bands.bottom && (line.from === "top-left" ? bands.right : bands.left)
      );
  }
}

export function isMagicSquareCellInRegion(
  size: number,
  cellIndex: number,
  region: MagicSquareBoardRegion,
): boolean {
  const row = Math.floor(cellIndex / size);
  const column = cellIndex % size;
  return (
    row >= region.row &&
    row < region.row + region.rowCount &&
    column >= region.column &&
    column < region.column + region.columnCount
  );
}
