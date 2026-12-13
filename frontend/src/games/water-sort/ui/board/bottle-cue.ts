export type WaterSortBottleCueKind = "hint" | "recall" | "completed";

export type WaterSortBottleCue = {
  bottleIndex: number;
  kind: WaterSortBottleCueKind;
  id: number;
};
