export type NurikabeCellCue =
  | { cellIndex: number; kind: "fitted"; id: number }
  | { cellIndex: number; kind: "pointed"; recallId: number | null }
  /** 指を添えず、輪郭だけで示す。 */
  | { cellIndex: number; kind: "marked"; recallId: number | null };
