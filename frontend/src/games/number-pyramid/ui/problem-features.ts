import {
  formatProblemFeatures,
  type ProblemFeature,
  type ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import {
  type NumberPyramidProblemFeatureAxisId,
  type NumberPyramidProblemFeatures,
  numberPyramidProblemFeatureAxes,
} from "@/games/number-pyramid/problem/problem-pool";

export const numberPyramidProblemFeatureAxisDisplays = {
  "base-size": {
    label: "下の段",
    valueFormat: { kind: "count", unit: "マス" },
  },
  "clue-count": {
    label: "最初の数",
    valueFormat: { kind: "count", unit: "個" },
  },
} as const satisfies Record<
  NumberPyramidProblemFeatureAxisId,
  ProblemFeatureAxisDisplay
>;

export function formatNumberPyramidProblemFeatures(
  features: NumberPyramidProblemFeatures,
): ProblemFeature[] {
  return formatProblemFeatures(
    features,
    numberPyramidProblemFeatureAxes,
    numberPyramidProblemFeatureAxisDisplays,
  );
}
