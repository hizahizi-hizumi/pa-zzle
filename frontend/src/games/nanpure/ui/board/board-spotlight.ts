/** `index` は0始まりで、ブロックは左上から行優先に数える。 */
export type NanpureBoardUnit = {
  kind: "row" | "column" | "block";
  index: number;
};

export type NanpureBoardSpotlight = {
  cellIndices: readonly number[];
  units: readonly NanpureBoardUnit[];
};
