export type FleetPuzzleCompletion = {
  /** 解いたときに霧が残っていたマス。 */
  mistCellIndices: readonly number[];
  /** 最後に手を入れたマス。 */
  originCellIndex: number;
};
