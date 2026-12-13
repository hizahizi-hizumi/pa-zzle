export type MinesweeperPuzzleState = {
  revealedCellIndices: readonly number[];
  flaggedCellIndices: readonly number[];
  steppedMineCellIndices: readonly number[];
};
