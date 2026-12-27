export type MinesweeperCellCueKind = "fitted" | "hint" | "recall";

export type MinesweeperCellCue = {
  cellIndex: number;
  kind: MinesweeperCellCueKind;
  // 同じマスの同じ合図をやり直すにはidを変える。
  id: number;
  pointed?: boolean;
};
