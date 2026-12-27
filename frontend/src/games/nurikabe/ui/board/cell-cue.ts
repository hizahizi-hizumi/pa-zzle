export type NurikabeCellCue =
  | { cellIndex: number; kind: "fitted"; id: number }
  | { cellIndex: number; kind: "pointed"; recallId: number | null };
