import {
  getMagicSquareMagicSum,
  type MagicSquareLine,
} from "@/games/magic-square/puzzle/board";

// 6×6の3桁の合計と盤の縁の間を狭幅でも空けるため、帯を広げる（魔方陣実装前提調査D-04）。
export function getMagicSquareSumBandRatio(size: number): number {
  return getMagicSquareMagicSum(size) >= 100 ? 1 : 0.8;
}

export const MAGIC_SQUARE_CELL_INSET_RATIO = 0.05;
export const MAGIC_SQUARE_SLAB_RIM_RATIO = MAGIC_SQUARE_CELL_INSET_RATIO;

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
): { left: boolean; right: boolean; bottom: boolean } {
  return {
    left: region.column === 0,
    right: region.column + region.columnCount === size,
    bottom: region.row + region.rowCount === size,
  };
}

// 帯のある辺は盤の縁の張り出しを帯に収めるため、帯のない上だけ高さに足す。
export function getMagicSquareFrameUnits(
  size: number,
  region: MagicSquareBoardRegion = getMagicSquareWholeRegion(size),
): {
  columns: number;
  rows: number;
} {
  const bands = getMagicSquareRegionBands(size, region);
  const bandRatio = getMagicSquareSumBandRatio(size);
  return {
    columns:
      region.columnCount +
      bandRatio * (Number(bands.left) + Number(bands.right)),
    rows:
      region.rowCount +
      (bands.bottom ? bandRatio : 0) +
      MAGIC_SQUARE_SLAB_RIM_RATIO,
  };
}

export type MagicSquareGridArea = { row: number; column: number };

export function getMagicSquareSlabArea(
  size: number,
  region: MagicSquareBoardRegion = getMagicSquareWholeRegion(size),
): {
  row: string;
  column: string;
} {
  const { left } = getMagicSquareRegionBands(size, region);
  return {
    row: `1 / span ${region.rowCount}`,
    column: `${left ? 2 : 1} / span ${region.columnCount}`,
  };
}

export function getMagicSquareLineSumArea(
  size: number,
  line: MagicSquareLine,
  region: MagicSquareBoardRegion = getMagicSquareWholeRegion(size),
): MagicSquareGridArea {
  const { left } = getMagicSquareRegionBands(size, region);
  const firstCellColumn = left ? 2 : 1;
  const rightBandColumn = region.columnCount + firstCellColumn;
  const bottomBandRow = region.rowCount + 1;
  switch (line.kind) {
    case "row":
      return { row: line.index - region.row + 1, column: rightBandColumn };
    case "column":
      return {
        row: bottomBandRow,
        column: line.index - region.column + firstCellColumn,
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

export const MAGIC_SQUARE_MAGIC_SUM_AREA: MagicSquareGridArea = {
  row: 1,
  column: 1,
};
