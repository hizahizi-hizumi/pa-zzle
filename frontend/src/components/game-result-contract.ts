export type GameResultMetric = {
  label: string;
  recordMetricId?: string;
  value: string;
  comparison?: {
    basis: "referenceTime" | "minimumMoves" | "targetCount";
    difference: number;
    display: string;
  };
};

export type GameResultDetailMetric = {
  label: string;
  value: string;
};

export type GameResultScoreCriterion = {
  label: string;
  description: string;
};

export type GameResultScoreCriteria = readonly GameResultScoreCriterion[];
