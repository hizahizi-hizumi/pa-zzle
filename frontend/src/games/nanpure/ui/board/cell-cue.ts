export type NanpureCellCueKind = "fitted" | "hint" | "recall";

export type NanpureCellCue = {
  cellIndex: number;
  kind: NanpureCellCueKind;
  id: number;
};
