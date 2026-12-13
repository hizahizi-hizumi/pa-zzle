export type WaterSortBottleCueKind = "hint" | "recall" | "completed";

export type WaterSortBottleCue = {
  bottleIndex: number;
  kind: WaterSortBottleCueKind;
  /** 変わると、同じボトルの同じ合図でもやり直す。 */
  id: number;
};
