export type MinesweeperCellCueKind = "fitted" | "hint" | "recall";

export type MinesweeperCellCue = {
  cellIndex: number;
  kind: MinesweeperCellCueKind;
  id: number;
  pointed?: boolean;
};
