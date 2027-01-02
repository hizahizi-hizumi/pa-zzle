/** 縦横 `size` マスの格子に収まる盤。マスの番号は、穴も含めて左上から右へ数える。 */
export type LightsOffBoard = {
  size: number;
  /** 明かりが無く、押せないマスの番号。小さい順に並べる。 */
  holeCellIndices: readonly number[];
};

/** マスごとの値。穴はいつも `false`。 */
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

export function getLightsOffBoardKey({
  size,
  holeCellIndices,
}: LightsOffBoard): string {
  return [size, ...holeCellIndices].join(".");
}

export function isLightsOffHole(
  { holeCellIndices }: LightsOffBoard,
  cellIndex: number,
): boolean {
  return holeCellIndices.includes(cellIndex);
}

export function isLightsOffPressableCell(
  board: LightsOffBoard,
  cellIndex: number,
): boolean {
  return (
    Number.isInteger(cellIndex) &&
    cellIndex >= 0 &&
    cellIndex < countLightsOffCells(board) &&
    !isLightsOffHole(board, cellIndex)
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
