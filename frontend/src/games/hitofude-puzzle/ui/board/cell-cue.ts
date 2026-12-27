export type HitofudePuzzleCellCue =
  | { cell: number; kind: "extended"; id: number }
  | { cell: number; kind: "mark"; recallId: number | null; pointed: boolean };
