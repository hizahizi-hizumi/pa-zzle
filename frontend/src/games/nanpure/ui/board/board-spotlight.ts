export type NanpureBoardUnit = {
  kind: "row" | "column" | "block";
  index: number;
};

export type NanpureBoardSpotlight = {
  cellIndices: readonly number[];
  units: readonly NanpureBoardUnit[];
};
