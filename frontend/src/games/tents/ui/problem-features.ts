import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type TentsProblemFeatureAxisId,
  type TentsProblemFeatures,
  tentsProblemFeatureAxes,
} from "@/games/tents/problem/problem-pool";

export const tentsProblemFeatureAxisDisplays = {
  "board-size": {
    label: "盤面",
    valueFormat: { kind: "square-board-size" },
  },
  "tree-count": {
    label: "木",
    valueFormat: { kind: "count", unit: "本", rangeWidth: 2 },
  },
  "isolated-tree-count": {
    label: "まわりに木の無い木",
    valueFormat: { kind: "count", unit: "本", rangeWidth: 3 },
  },
} as const satisfies Record<
  TentsProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatTentsProblemFeatures(
  features: TentsProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    tentsProblemFeatureAxes,
    tentsProblemFeatureAxisDisplays,
  );
}
