/** 正方形の盤。マスの番号は左上から右へ数える。 */
export type LightsOffBoard = {
  size: number;
};

export type LightsOffCellFlags = readonly boolean[];

export type LightsOffCellPosition = { row: number; column: number };

export function getLightsOffCellPosition(
  size: number,
  cellIndex: number,
): LightsOffCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

export function countLightsOffCells({ size }: LightsOffBoard): number {
  return size * size;
}

export function isLightsOffCell(
  board: LightsOffBoard,
  cellIndex: number,
): boolean {
  return (
    Number.isInteger(cellIndex) &&
    cellIndex >= 0 &&
    cellIndex < countLightsOffCells(board)
  );
}

export function createEmptyLightsOffCellFlags(
  board: LightsOffBoard,
): LightsOffCellFlags {
  return Array.from({ length: countLightsOffCells(board) }, () => false);
}

export function listFlaggedLightsOffCells(flags: LightsOffCellFlags): number[] {
  return flags.flatMap((flagged, cellIndex) => (flagged ? [cellIndex] : []));
}
