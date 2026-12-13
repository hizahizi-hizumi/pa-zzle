export type TakuzuCellCueKind = "fitted" | "hint" | "recall";

export type TakuzuCellCue = {
  cellIndex: number;
  kind: TakuzuCellCueKind;
  id: number;
  pointed?: boolean;
};
